#!/bin/zsh
# Saves the throwaway Console wallet key to ~/Downloads/leash/.console.env without echoing it.
# The sweep script reads it once, sends the test AVAX to the deployer, then deletes the file.
umask 077
print -n "Paste the Console wallet private key (input hidden), then press Enter: "
read -s KEY
print ""
if [[ -z "$KEY" ]]; then
  print "Nothing pasted. Run this again."
  exit 1
fi
print -r -- "CONSOLE_KEY=$KEY" > "$HOME/Downloads/leash/.console.env"
unset KEY
print "Saved. You can go back to the chat."
