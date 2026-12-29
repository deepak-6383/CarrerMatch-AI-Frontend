import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'

import { api } from '../api/endpoints'
import { keys, useThread, useThreads } from '../api/queries'
import type { AgentReply, PendingAction } from '../api/types'
import { Badge, Button, Card, ErrorMessage, Loading, PageHeader, Spinner, inputClass } from '../components/ui'
import { formatDateTime } from '../lib/format'
import { Markdown } from '../lib/markdown'

export const MESSAGE_MAX = 2000

const EXAMPLES = [
  'What have I uploaded?',
  'Which of my saved jobs suits me best?',
  'What should I improve for that job?',
  'What experience do I have with Python?',
  'How is my job search going?',
]

function Bubble({ role, children }: { role: 'user' | 'assistant'; children: ReactNode }) {
  const mine = role === 'user'
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-lg px-4 py-3 text-sm ${
          mine ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-800'
        }`}
      >
        {children}
      </div>
    </div>
  )
}

function ConfirmationCard({
  action,
  onDecide,
  busy,
}: {
  action: PendingAction
  onDecide: (approved: boolean) => void
  busy: boolean
}) {
  return (
    <div role="alertdialog" aria-label="Confirm action" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
      <p className="font-semibold text-amber-900">Please confirm</p>
      <p className="mt-1 text-amber-900">{action.description}</p>
      <p className="mt-1 text-xs text-amber-700">This cannot be undone. Expires {formatDateTime(action.expires_at)}.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="danger" busy={busy} onClick={() => onDecide(true)}>
          Yes, do it
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => onDecide(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

function Steps({ reply }: { reply: AgentReply }) {
  if (!reply.steps.length) return null
  return (
    <details className="text-xs text-slate-500">
      <summary className="cursor-pointer">How I got this ({reply.steps.length} steps)</summary>
      <ol className="mt-1 list-decimal space-y-0.5 pl-5">
        {reply.steps.map((step, index) => (
          <li key={index}>
            <span className="font-mono">{step.node}</span>: {step.detail}
          </li>
        ))}
      </ol>
    </details>
  )
}

export function AgentPage() {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const threadId = params.get('thread')
  const threads = useThreads()
  const thread = useThread(threadId)
  const [message, setMessage] = useState('')
  const [lastReply, setLastReply] = useState<AgentReply | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  const refreshAfter = async (reply: AgentReply) => {
    setLastReply(reply)
    if (reply.thread_id !== threadId) setParams({ thread: reply.thread_id })
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.thread(reply.thread_id) }),
      queryClient.invalidateQueries({ queryKey: keys.threads }),
    ])
    // The agent may have computed matches or deleted documents.
    void queryClient.invalidateQueries({ queryKey: keys.matches })
    void queryClient.invalidateQueries({ queryKey: keys.resumes })
    void queryClient.invalidateQueries({ queryKey: keys.jobs })
  }

  const send = useMutation({
    mutationFn: (text: string) => api.agent.chat(text, threadId),
    onSuccess: async (reply) => {
      setMessage('')
      await refreshAfter(reply)
    },
  })
  const confirm = useMutation({
    mutationFn: (approved: boolean) => api.agent.confirm(threadId!, approved),
    onSuccess: refreshAfter,
    onError: () => void queryClient.invalidateQueries({ queryKey: keys.thread(threadId ?? '') }),
  })
  const removeThread = useMutation({
    mutationFn: (id: string) => api.agent.removeThread(id),
    onSuccess: async () => {
      setParams({})
      setLastReply(null)
      await queryClient.invalidateQueries({ queryKey: keys.threads })
    },
  })

  const messageCount = thread.data?.messages.length ?? 0
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' })
  }, [messageCount, send.isPending])

  const trimmed = message.trim()
  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (!trimmed || send.isPending) return
    send.mutate(trimmed)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) submit(event)
  }
  const startNew = () => {
    setParams({})
    setLastReply(null)
    send.reset()
  }

  const pending = thread.data?.pending_action ?? null
  const showSteps = lastReply && lastReply.thread_id === threadId

  return (
    <>
      <PageHeader
        title="Career agent"
        description="Chat with the AI agent. It plans what to do, then uses your real data: it lists your documents, scores matches, ranks jobs and suggests improvements. Deleting anything always needs your confirmation."
      />
      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <Card title="Conversations" actions={<Button variant="secondary" onClick={startNew}>New</Button>} className="h-fit">
          {threads.isPending && <Loading />}
          <ErrorMessage error={threads.error} />
          {threads.data?.length === 0 && <p className="text-sm text-slate-500">No conversations yet.</p>}
          <ul className="space-y-1">
            {threads.data?.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setParams({ thread: item.id })
                    setLastReply(null)
                  }}
                  className={`w-full rounded-md px-2 py-2 text-left text-sm ${item.id === threadId ? 'bg-indigo-50 text-indigo-800' : 'hover:bg-slate-100'}`}
                >
                  <span className="line-clamp-2">{item.title}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    {formatDateTime(item.updated_at)}
                    {item.has_pending_action && <Badge tone="amber">needs confirmation</Badge>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={thread.data?.title ?? 'New conversation'}
          actions={
            threadId && (
              <Button variant="ghost" busy={removeThread.isPending} onClick={() => removeThread.mutate(threadId)}>
                Delete conversation
              </Button>
            )
          }
        >
          <div className="flex min-h-80 flex-col gap-3">
            {threadId && thread.isPending && <Loading />}
            <ErrorMessage error={thread.error ?? removeThread.error} />
            {!threadId && !send.isPending && (
              <div className="text-sm text-slate-600">
                <p>Try asking:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setMessage(example)}
                      className="rounded-full border border-slate-300 px-3 py-1 text-xs hover:bg-slate-100"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {thread.data?.messages.map((item) => (
              <Bubble key={item.id} role={item.role}>
                {item.role === 'assistant' ? <Markdown text={item.content} /> : <p className="whitespace-pre-wrap">{item.content}</p>}
              </Bubble>
            ))}
            {send.isPending && (
              <>
                <Bubble role="user">
                  <p className="whitespace-pre-wrap">{send.variables}</p>
                </Bubble>
                <Bubble role="assistant">
                  <span className="flex items-center gap-2 text-slate-500">
                    <Spinner small /> Working on it… (planning and running tools can take up to a minute)
                  </span>
                </Bubble>
              </>
            )}
            {showSteps && <Steps reply={lastReply} />}
            {pending && <ConfirmationCard action={pending} busy={confirm.isPending} onDecide={(approved) => confirm.mutate(approved)} />}
            <ErrorMessage error={confirm.error} />
            <div ref={bottom} />
          </div>

          <form onSubmit={submit} className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-end">
            <textarea
              aria-label="Message"
              className={`${inputClass} min-h-12 flex-1`}
              value={message}
              maxLength={MESSAGE_MAX}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder={pending ? 'Sending a new message cancels the pending action' : 'Ask the agent… (Enter to send, Shift+Enter for a new line)'}
              disabled={send.isPending}
            />
            <Button type="submit" busy={send.isPending} disabled={!trimmed}>
              Send
            </Button>
          </form>
          <ErrorMessage error={send.error} />
        </Card>
      </div>
    </>
  )
}
