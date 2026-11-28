import { DocsPager, DocsSidebar, DocsToc } from "@/components/docs";

export const metadata = { title: "Leash Docs" };

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_200px]">
      <aside className="hidden lg:block">
        <div className="sticky top-14 max-h-[calc(100vh-56px)] overflow-y-auto border-r border-line py-10 pr-6">
          <DocsSidebar />
        </div>
      </aside>
      <article id="docs-content" className="prose-docs min-w-0 max-w-[760px] py-10">
        <details className="mb-6 rounded-lg border border-line bg-panel p-3 lg:hidden">
          <summary className="cursor-pointer text-sm text-muted">Docs menu</summary>
          <div className="mt-4">
            <DocsSidebar />
          </div>
        </details>
        {children}
        <DocsPager />
      </article>
      <aside className="hidden xl:block">
        <div className="sticky top-14 py-10">
          <DocsToc />
        </div>
      </aside>
    </div>
  );
}
