import { jsonLdString } from "@/lib/seo";
/** One JSON-LD <script> per page. Server-rendered into the static HTML at build time. */
export default function JsonLd({ graph }: { graph: unknown[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(graph) }} />;
}
