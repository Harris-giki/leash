// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title LeashVault
/// @notice Holds stablecoins for people who run AI agents and lets each agent spend
///         them only inside rules its owner sets on-chain: a per-payment cap, a daily
///         budget, an optional list of allowed payees, and a threshold above which a
///         human has to approve the payment. Agents never hold funds. They sign a
///         payment intent (EIP-712); anyone can submit it (an x402 facilitator, the
///         payee or the agent itself) and the vault enforces the rules before paying.
contract LeashVault is EIP712, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ---------------------------------------------------------------- types

    struct PolicyParams {
        uint128 perPaymentLimit; // largest single payment allowed
        uint128 dailyLimit; // total the agent may spend per 24h window
        uint128 approvalThreshold; // payments >= this need owner approval; 0 disables
        bool restrictPayees; // if true, only allow-listed payees can be paid
    }

    struct Policy {
        address owner;
        uint128 perPaymentLimit;
        uint128 dailyLimit;
        uint128 approvalThreshold;
        uint128 spentInWindow;
        uint64 windowStart;
        bool active;
        bool restrictPayees;
    }

    /// @dev Signed by the agent's key. `resource` binds the payment to what is bought
    ///      (for x402, the hash of the requested URL).
    struct PaymentIntent {
        address agent;
        address payee;
        uint256 amount;
        bytes32 nonce;
        uint256 validAfter;
        uint256 validBefore;
        bytes32 resource;
    }

    enum RequestStatus {
        None,
        Pending,
        Approved,
        Rejected
    }

    struct ApprovalRequest {
        address agent;
        address owner;
        address payee;
        uint128 amount;
        uint64 createdAt;
        uint64 expiresAt;
        RequestStatus status;
        bytes32 resource;
    }

    // ------------------------------------------------------------- constants

    bytes32 public constant PAYMENT_INTENT_TYPEHASH = keccak256(
        "PaymentIntent(address agent,address payee,uint256 amount,bytes32 nonce,uint256 validAfter,uint256 validBefore,bytes32 resource)"
    );
    uint256 public constant WINDOW = 1 days;
    uint256 public constant APPROVAL_TTL = 1 days;
    uint256 public constant MAX_AGENTS_PER_OWNER = 64;

    // --------------------------------------------------------------- storage

    IERC20 public immutable token;

    mapping(address owner => uint256) public balanceOf;
    mapping(address owner => bool) public ownerPaused;
    mapping(address agent => Policy) private _policies;
    mapping(address agent => mapping(address payee => bool)) public isAllowedPayee;
    mapping(address agent => mapping(bytes32 nonce => bool)) public nonceUsed;
    mapping(address owner => address[]) private _agentsOf;
    mapping(uint256 id => ApprovalRequest) private _requests;
    uint256 public requestCount;

    // ---------------------------------------------------------------- events

    event Deposited(address indexed owner, address indexed from, uint256 amount);
    event Withdrawn(address indexed owner, address indexed to, uint256 amount);
    event AgentRegistered(address indexed owner, address indexed agent, string name, string metadataURI);
    event PolicyUpdated(
        address indexed owner,
        address indexed agent,
        uint128 perPaymentLimit,
        uint128 dailyLimit,
        uint128 approvalThreshold,
        bool restrictPayees
    );
    event PayeeAllowed(address indexed owner, address indexed agent, address indexed payee, bool allowed);
    event AgentStatusChanged(address indexed owner, address indexed agent, bool active);
    event AgentRemoved(address indexed owner, address indexed agent);
    event OwnerPauseChanged(address indexed owner, bool paused);
    event PaymentExecuted(
        address indexed owner,
        address indexed agent,
        address indexed payee,
        uint256 amount,
        bytes32 nonce,
        bytes32 resource,
        uint256 requestId
    );
    event ApprovalRequested(
        uint256 indexed requestId,
        address indexed owner,
        address indexed agent,
        address payee,
        uint256 amount,
        bytes32 resource,
        uint64 expiresAt
    );
    event ApprovalResolved(uint256 indexed requestId, address indexed owner, bool approved);

    // ---------------------------------------------------------------- errors

    error ZeroAddress();
    error ZeroAmount();
    error InsufficientBalance(uint256 available, uint256 needed);
    error AgentAlreadyRegistered(address agent);
    error NotAgentOwner(address agent);
    error TooManyAgents();
    error InvalidPolicy();
    error IntentNotYetValid();
    error IntentExpired();
    error NonceAlreadyUsed();
    error InvalidSignature();
    error UnknownAgent();
    error AgentInactive();
    error OwnerIsPaused();
    error PayeeNotAllowed(address payee);
    error ExceedsPerPaymentLimit(uint256 amount, uint256 limit);
    error ExceedsDailyLimit(uint256 remaining, uint256 amount);
    error RequestNotPending(uint256 requestId);
    error RequestExpired(uint256 requestId);

    // ------------------------------------------------------------- modifiers

    modifier onlyAgentOwner(address agent) {
        if (_policies[agent].owner != msg.sender) revert NotAgentOwner(agent);
        _;
    }

    constructor(IERC20 token_) EIP712("LeashVault", "1") {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    // ------------------------------------------------------------- treasury

    /// @notice Add stablecoins to the caller's vault balance.
    function deposit(uint256 amount) external nonReentrant {
        _deposit(msg.sender, amount);
    }

    /// @notice Add stablecoins to another owner's vault balance (for example, a team top-up).
    function depositFor(address owner, uint256 amount) external nonReentrant {
        if (owner == address(0)) revert ZeroAddress();
        _deposit(owner, amount);
    }

    function _deposit(address owner, uint256 amount) private {
        if (amount == 0) revert ZeroAmount();
        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        uint256 received = token.balanceOf(address(this)) - before;
        balanceOf[owner] += received;
        emit Deposited(owner, msg.sender, received);
    }

    /// @notice Move stablecoins out of the caller's vault balance.
    function withdraw(uint256 amount, address to) external nonReentrant {
        if (to == address(0)) revert ZeroAddress();
        if (amount == 0) revert ZeroAmount();
        uint256 bal = balanceOf[msg.sender];
        if (bal < amount) revert InsufficientBalance(bal, amount);
        balanceOf[msg.sender] = bal - amount;
        token.safeTransfer(to, amount);
        emit Withdrawn(msg.sender, to, amount);
    }

    /// @notice Stop every agent of the caller from spending, or let them spend again.
    function setOwnerPaused(bool paused) external {
        ownerPaused[msg.sender] = paused;
        emit OwnerPauseChanged(msg.sender, paused);
    }

    // ---------------------------------------------------------------- agents

    /// @notice Give an agent key a spending policy funded from the caller's balance.
    function registerAgent(
        address agent,
        PolicyParams calldata params,
        address[] calldata payees,
        string calldata name,
        string calldata metadataURI
    ) external {
        if (agent == address(0)) revert ZeroAddress();
        if (_policies[agent].owner != address(0)) revert AgentAlreadyRegistered(agent);
        if (_agentsOf[msg.sender].length >= MAX_AGENTS_PER_OWNER) revert TooManyAgents();
        _validate(params);

        _policies[agent] = Policy({
            owner: msg.sender,
            perPaymentLimit: params.perPaymentLimit,
            dailyLimit: params.dailyLimit,
            approvalThreshold: params.approvalThreshold,
            spentInWindow: 0,
            windowStart: uint64(block.timestamp),
            active: true,
            restrictPayees: params.restrictPayees
        });
        _agentsOf[msg.sender].push(agent);

        emit AgentRegistered(msg.sender, agent, name, metadataURI);
        emit PolicyUpdated(
            msg.sender, agent, params.perPaymentLimit, params.dailyLimit, params.approvalThreshold, params.restrictPayees
        );
        for (uint256 i; i < payees.length; ++i) {
            _setPayee(agent, payees[i], true);
        }
    }

    function updatePolicy(address agent, PolicyParams calldata params) external onlyAgentOwner(agent) {
        _validate(params);
        Policy storage p = _policies[agent];
        p.perPaymentLimit = params.perPaymentLimit;
        p.dailyLimit = params.dailyLimit;
        p.approvalThreshold = params.approvalThreshold;
        p.restrictPayees = params.restrictPayees;
        emit PolicyUpdated(
            msg.sender, agent, params.perPaymentLimit, params.dailyLimit, params.approvalThreshold, params.restrictPayees
        );
    }

    function setPayees(address agent, address[] calldata payees, bool allowed) external onlyAgentOwner(agent) {
        for (uint256 i; i < payees.length; ++i) {
            _setPayee(agent, payees[i], allowed);
        }
    }

    function setAgentActive(address agent, bool active) external onlyAgentOwner(agent) {
        _policies[agent].active = active;
        emit AgentStatusChanged(msg.sender, agent, active);
    }

    /// @notice Delete an agent's policy. Its key can never spend the caller's funds again.
    function removeAgent(address agent) external onlyAgentOwner(agent) {
        address[] storage list = _agentsOf[msg.sender];
        uint256 n = list.length;
        for (uint256 i; i < n; ++i) {
            if (list[i] == agent) {
                list[i] = list[n - 1];
                list.pop();
                break;
            }
        }
        delete _policies[agent];
        emit AgentRemoved(msg.sender, agent);
    }

    // -------------------------------------------------------------- payments

    /// @notice Settle a payment the agent signed. Pays immediately if it fits the policy,
    ///         or opens an approval request if it is at or above the approval threshold.
    /// @return executed True if funds moved now; false if an approval request was opened.
    /// @return requestId The approval request id (0 when executed immediately).
    function pay(PaymentIntent calldata intent, bytes calldata signature)
        external
        nonReentrant
        returns (bool executed, uint256 requestId)
    {
        Policy storage p = _checkIntent(intent, signature);
        nonceUsed[intent.agent][intent.nonce] = true;

        if (p.approvalThreshold != 0 && intent.amount >= p.approvalThreshold) {
            requestId = ++requestCount;
            uint64 expiresAt = uint64(block.timestamp + APPROVAL_TTL);
            _requests[requestId] = ApprovalRequest({
                agent: intent.agent,
                owner: p.owner,
                payee: intent.payee,
                amount: uint128(intent.amount),
                createdAt: uint64(block.timestamp),
                expiresAt: expiresAt,
                status: RequestStatus.Pending,
                resource: intent.resource
            });
            emit ApprovalRequested(
                requestId, p.owner, intent.agent, intent.payee, intent.amount, intent.resource, expiresAt
            );
            return (false, requestId);
        }

        _rollWindow(p);
        p.spentInWindow += uint128(intent.amount);
        _transferFromOwner(p.owner, intent.payee, intent.amount);
        emit PaymentExecuted(p.owner, intent.agent, intent.payee, intent.amount, intent.nonce, intent.resource, 0);
        return (true, 0);
    }

    /// @notice Approve a pending request. The human approval replaces the daily-limit
    ///         check, but the payment still counts toward today's spend.
    function approveRequest(uint256 requestId) external nonReentrant {
        ApprovalRequest storage r = _pendingRequestOf(requestId);
        r.status = RequestStatus.Approved;

        Policy storage p = _policies[r.agent];
        if (p.owner == msg.sender) {
            _rollWindow(p);
            p.spentInWindow += r.amount;
        }
        _transferFromOwner(msg.sender, r.payee, r.amount);
        emit ApprovalResolved(requestId, msg.sender, true);
        emit PaymentExecuted(msg.sender, r.agent, r.payee, r.amount, bytes32(0), r.resource, requestId);
    }

    function rejectRequest(uint256 requestId) external {
        ApprovalRequest storage r = _requests[requestId];
        if (r.owner != msg.sender) revert NotAgentOwner(r.agent);
        if (r.status != RequestStatus.Pending) revert RequestNotPending(requestId);
        r.status = RequestStatus.Rejected;
        emit ApprovalResolved(requestId, msg.sender, false);
    }

    // ------------------------------------------------------------------ views

    function getPolicy(address agent) external view returns (Policy memory) {
        return _policies[agent];
    }

    function agentsOf(address owner) external view returns (address[] memory) {
        return _agentsOf[owner];
    }

    function getRequest(uint256 requestId) external view returns (ApprovalRequest memory) {
        return _requests[requestId];
    }

    /// @notice How much the agent can still spend in the current 24h window.
    function remainingToday(address agent) public view returns (uint256) {
        Policy storage p = _policies[agent];
        if (p.owner == address(0)) return 0;
        uint256 spent = block.timestamp >= uint256(p.windowStart) + WINDOW ? 0 : p.spentInWindow;
        return p.dailyLimit > spent ? p.dailyLimit - spent : 0;
    }

    function hashIntent(PaymentIntent calldata intent) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(
                abi.encode(
                    PAYMENT_INTENT_TYPEHASH,
                    intent.agent,
                    intent.payee,
                    intent.amount,
                    intent.nonce,
                    intent.validAfter,
                    intent.validBefore,
                    intent.resource
                )
            )
        );
    }

    /// @notice Run every check `pay` runs, without changing state. Reverts with the
    ///         reason the payment would fail. Facilitators call this before submitting.
    function checkIntent(PaymentIntent calldata intent, bytes calldata signature)
        external
        view
        returns (bool needsApproval)
    {
        Policy storage p = _checkIntent(intent, signature);
        return p.approvalThreshold != 0 && intent.amount >= p.approvalThreshold;
    }

    function domainSeparator() external view returns (bytes32) {
        return _domainSeparatorV4();
    }

    // -------------------------------------------------------------- internals

    function _checkIntent(PaymentIntent calldata intent, bytes calldata signature)
        private
        view
        returns (Policy storage p)
    {
        if (intent.amount == 0) revert ZeroAmount();
        if (intent.payee == address(0)) revert ZeroAddress();
        if (block.timestamp < intent.validAfter) revert IntentNotYetValid();
        if (block.timestamp > intent.validBefore) revert IntentExpired();
        if (nonceUsed[intent.agent][intent.nonce]) revert NonceAlreadyUsed();
        if (!SignatureChecker.isValidSignatureNow(intent.agent, hashIntent(intent), signature)) {
            revert InvalidSignature();
        }

        p = _policies[intent.agent];
        if (p.owner == address(0)) revert UnknownAgent();
        if (!p.active) revert AgentInactive();
        if (ownerPaused[p.owner]) revert OwnerIsPaused();
        if (p.restrictPayees && !isAllowedPayee[intent.agent][intent.payee]) revert PayeeNotAllowed(intent.payee);
        if (intent.amount > p.perPaymentLimit) revert ExceedsPerPaymentLimit(intent.amount, p.perPaymentLimit);

        bool needsApproval = p.approvalThreshold != 0 && intent.amount >= p.approvalThreshold;
        if (!needsApproval) {
            uint256 remaining = remainingToday(intent.agent);
            if (intent.amount > remaining) revert ExceedsDailyLimit(remaining, intent.amount);
            uint256 bal = balanceOf[p.owner];
            if (bal < intent.amount) revert InsufficientBalance(bal, intent.amount);
        }
    }

    function _pendingRequestOf(uint256 requestId) private view returns (ApprovalRequest storage r) {
        r = _requests[requestId];
        if (r.owner != msg.sender) revert NotAgentOwner(r.agent);
        if (r.status != RequestStatus.Pending) revert RequestNotPending(requestId);
        if (block.timestamp > r.expiresAt) revert RequestExpired(requestId);
    }

    function _rollWindow(Policy storage p) private {
        if (block.timestamp >= uint256(p.windowStart) + WINDOW) {
            p.windowStart = uint64(block.timestamp);
            p.spentInWindow = 0;
        }
    }

    function _transferFromOwner(address owner, address payee, uint256 amount) private {
        uint256 bal = balanceOf[owner];
        if (bal < amount) revert InsufficientBalance(bal, amount);
        balanceOf[owner] = bal - amount;
        token.safeTransfer(payee, amount);
    }

    function _setPayee(address agent, address payee, bool allowed) private {
        if (payee == address(0)) revert ZeroAddress();
        isAllowedPayee[agent][payee] = allowed;
        emit PayeeAllowed(msg.sender, agent, payee, allowed);
    }

    function _validate(PolicyParams calldata params) private pure {
        if (params.perPaymentLimit == 0 || params.dailyLimit == 0) revert InvalidPolicy();
        if (params.perPaymentLimit > params.dailyLimit && params.approvalThreshold == 0) revert InvalidPolicy();
    }
}
