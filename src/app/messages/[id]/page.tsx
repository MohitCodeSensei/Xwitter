import MessagesPage from '../page'

export default async function MessageThreadPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <MessagesPage initialConversationId={id} />
}
