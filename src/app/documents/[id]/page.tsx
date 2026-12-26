import { NotoEditor } from "@/components/editor/noto-editor";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <NotoEditor documentId={id} />;
}
