'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Check, CheckCheck, ChevronDown, ChevronRight, CircleAlert, Copy, Inbox, Loader2, MessageCircle, RefreshCw, Search, Send, Settings2, Smartphone, X } from 'lucide-react';
import type { InboxConversation, InboxMessage, InboxOverview, WhatsAppConnection } from '@/types/whatsapp';
import styles from './inbox.module.css';

export type InboxRequest = <T>(path: string, init?: RequestInit) => Promise<T>;
interface InboxResponse {
  items: InboxConversation[]; overview: InboxOverview; connection: WhatsAppConnection;
  hasMore: boolean; nextCursor: string | null;
}
interface ThreadResponse { conversation: InboxConversation; messages: InboxMessage[]; hasMore: boolean; nextCursor: string | null }
type Filter = 'all' | 'unread' | 'open' | 'resolved';

const date = (time: number, options: Intl.DateTimeFormatOptions) => new Date(time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...options });
const clock = (time: number) => date(time, { hour: '2-digit', minute: '2-digit' });
const day = (time: number) => date(time, { day: 'numeric', month: 'short', year: 'numeric' });
function initials(name: string) { return name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
function mergeMessages(current: InboxMessage[], incoming: InboxMessage[]) {
  const map = new Map(current.map(message => [message.id, message]));
  incoming.forEach(message => map.set(message.id, message));
  return [...map.values()].sort((a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id));
}

export function WhatsAppInbox({ request }: { request: InboxRequest }) {
  const [data, setData] = useState<InboxResponse | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const loadedMore = useRef(false);
  const fetching = useRef(false);
  const activeSignal = useRef<AbortSignal | undefined>(undefined);

  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (fetching.current && !activeSignal.current?.aborted) return;
    fetching.current = true;
    activeSignal.current = signal;
    setRefreshing(true);
    try {
      const result = await request<InboxResponse>('/api/admin/whatsapp', { signal });
      if (signal?.aborted) return;
      setData(previous => {
        if (!previous || !loadedMore.current) return result;
        const items = new Map(previous.items.map(item => [item.phone, item]));
        result.items.forEach(item => items.set(item.phone, item));
        return { ...result, items: [...items.values()].sort((a, b) => b.lastMessageAt - a.lastMessageAt),
          hasMore: previous.hasMore, nextCursor: previous.nextCursor };
      });
      setError('');
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Unable to load conversations.'); }
    finally { if (activeSignal.current === signal) fetching.current = false; if (!signal?.aborted) setRefreshing(false); }
  }, [request]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = setInterval(() => { if (!document.hidden) void refresh(controller.signal); }, 10000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refresh]);

  const loadMore = async () => {
    if (!data?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const result = await request<InboxResponse>(`/api/admin/whatsapp?cursor=${encodeURIComponent(data.nextCursor)}`);
      loadedMore.current = true;
      setData(previous => {
        if (!previous) return result;
        const items = new Map(previous.items.map(item => [item.phone, item]));
        result.items.forEach(item => items.set(item.phone, item));
        return { ...result, items: [...items.values()].sort((a, b) => b.lastMessageAt - a.lastMessageAt) };
      });
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load more conversations.'); }
    finally { setLoadingMore(false); }
  };
  const items = (data?.items || []).filter(item => {
    const matches = filter === 'all' || (filter === 'unread' ? item.unreadCount > 0 : item.status === filter);
    const search = query.trim().toLowerCase();
    return matches && (!search || `${item.contactName || ''} ${item.phone} ${item.lastMessage}`.toLowerCase().includes(search));
  });
  const contact = data?.items.find(item => item.phone === selected);
  const overview = data?.overview;

  return (
    <div className={styles.workspace}>
      <header className={styles.topbar}>
        <div className={styles.pageTitle}><span className={styles.brandMark}><MessageCircle size={20} /></span><div><p className={styles.eyebrow}>YESCA TEAM · COMMUNICATIONS</p><h1>WhatsApp inbox</h1></div></div>
        <div className={styles.topActions}>
          <span className={styles.connectionPill}><span className={data?.connection.sendingReady ? styles.onlineDot : styles.pendingDot} />{data?.connection.sendingReady ? 'Sending configured' : 'Setup pending'}</span>
          <button className={styles.iconButton} onClick={() => void refresh()} aria-label="Refresh inbox" disabled={refreshing}><RefreshCw size={17} className={refreshing ? styles.spin : ''} /></button>
          <button className={styles.outlineButton} onClick={() => setSetupOpen(!setupOpen)} aria-expanded={setupOpen} aria-label="Connection settings"><Settings2 size={16} /><span>Connection</span></button>
        </div>
      </header>

      <div className={styles.metrics}>
        <Metric label="Conversations" value={overview?.conversations} icon={<MessageCircle size={16} />} />
        <Metric label="Unread messages" value={overview?.unread} icon={<Inbox size={16} />} />
        <Metric label="Received" value={overview?.inbound} icon={<ArrowDownLeft size={16} />} />
        <Metric label="Sent & attempted" value={overview?.outbound} icon={<ArrowUpRight size={16} />} />
        <Metric label="Failed" value={overview?.failed} icon={<CircleAlert size={16} />} />
      </div>
      {setupOpen && data && <section className={styles.setup} aria-label="WhatsApp connection settings">
        <div><strong>Dualhook coexistence</strong><p>This inbox uses the separate Dualhook number and callback. Keys are configured on the server.</p>
          <code>{data.connection.webhookUrl}</code>
          {!data.connection.accountConfigured && <p>Add <code>DUALHOOK_BUSINESS_ACCOUNT_ID</code> to validate incoming events. The alternate callback adds the Dualhook webhook secret to the URL.</p>}
          {!!data.connection.missing.length && <p>Still needed: <code>{data.connection.missing.join(', ')}</code></p>}
        </div>
        <div className={styles.setupActions}>{data.connection.secureWebhookUrl && <button className={styles.outlineButton} onClick={async () => {
          try { await navigator.clipboard.writeText(data.connection.secureWebhookUrl!); setCopied(true); }
          catch { setError('Could not copy the callback. Allow clipboard access and try again.'); }
        }}><Copy size={15} />{copied ? 'Copied' : 'Copy alternate callback'}</button>}<button className={styles.iconButton} onClick={() => setSetupOpen(false)} aria-label="Close connection settings"><X size={16} /></button></div>
      </section>}
      {error && <div className={styles.errorBanner} role="alert"><CircleAlert size={16} /><span>{error}</span><button onClick={() => void refresh()}>Try again</button></div>}

      <div className={`${styles.inbox} ${selected ? styles.hasSelection : ''}`}>
        <aside className={styles.conversationList} aria-label="Conversations">
          <div className={styles.listHeading}><div><h2>Messages</h2><span>{overview ? `${overview.conversations.toLocaleString('en-IN')} conversations` : 'Loading your inbox'}</span></div><span className={styles.channelIcon}><MessageCircle size={18} /></span></div>
          <div className={styles.search}><Search size={16} /><input aria-label="Search loaded conversations" placeholder="Search name, number or message" value={query} onChange={event => setQuery(event.target.value)} />{query && <button onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>}</div>
          <div className={styles.filters} aria-label="Conversation filters">{(['all', 'unread', 'open', 'resolved'] as const).map(value => <button key={value} aria-pressed={filter === value} className={filter === value ? styles.activeFilter : ''} onClick={() => setFilter(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
          <div className={styles.listScroll}>
            {!data && !error ? <div className={styles.skeletons} aria-label="Loading conversations">{[1, 2, 3, 4, 5].map(n => <div key={n} className={styles.skeletonRow}><span /><div><i /><i /></div></div>)}</div> : !items.length ? <div className={styles.listEmpty}><Inbox size={28} /><strong>{query || filter !== 'all' ? 'No matching conversations' : 'Your conversations start here'}</strong><p>{query || filter !== 'all' ? 'Try another search or load more conversations.' : 'Messages will appear when someone contacts YESCA or a message is sent.'}</p></div> : items.map(item => <button key={item.phone} className={`${styles.conversationRow} ${selected === item.phone ? styles.selectedRow : ''}`} onClick={() => setSelected(item.phone)} aria-pressed={selected === item.phone}>
              <span className={styles.avatar}>{initials(item.contactName || item.phone.slice(-2))}</span>
              <span className={styles.rowContent}><span className={styles.rowTop}><strong>{item.contactName || `+${item.phone}`}</strong><time dateTime={new Date(item.lastMessageAt).toISOString()}>{day(item.lastMessageAt) === day(Date.now()) ? clock(item.lastMessageAt) : date(item.lastMessageAt, { day: 'numeric', month: 'short' })}</time></span>
                <span className={styles.rowBottom}><span>{item.lastDirection === 'outbound' ? 'You: ' : ''}{item.lastMessage}</span>{item.unreadCount > 0 && <b className={styles.unreadBadge}>{item.unreadCount > 99 ? '99+' : item.unreadCount}</b>}</span></span>
            </button>)}
            {data?.hasMore && <button className={styles.loadMore} onClick={() => void loadMore()} disabled={loadingMore}>{loadingMore ? <Loader2 size={15} className={styles.spin} /> : <ChevronDown size={15} />}Load more conversations</button>}
          </div>
          <div className={styles.listFooter}><span className={styles.onlineDot} />Updates every 10 seconds{data && data.items.length < data.overview.conversations && <span>Search covers {data.items.length} loaded</span>}</div>
        </aside>
        {selected ? <Conversation key={selected} phone={selected} contact={contact} connection={data?.connection} request={request} onBack={() => setSelected(null)} onUpdate={() => void refresh()} /> : <div className={styles.welcome}>
          <div className={styles.welcomeArt}><span><MessageCircle size={42} strokeWidth={1.4} /></span><i><CheckCheck size={20} /></i></div><p className={styles.eyebrow}>ONE PLACE FOR EVERY CONVERSATION</p><h2>A little closer to your community.</h2><p>Choose a conversation to read messages and reply as the YESCA team. Replies sent from the WhatsApp Business app appear here too.</p><div className={styles.welcomeNote}><Smartphone size={16} />Business app + admin inbox, together</div>
        </div>}
      </div>
    </div>
  );
}

function Metric({ label, value, icon }: { label: string; value?: number; icon: React.ReactNode }) {
  return <div className={styles.metric}><div><span>{label}</span><strong>{value === undefined ? '—' : value.toLocaleString('en-IN')}</strong></div><i>{icon}</i></div>;
}

function Conversation({ phone, contact, connection, request, onBack, onUpdate }: {
  phone: string; contact?: InboxConversation; connection?: WhatsAppConnection;
  request: InboxRequest; onBack: () => void; onUpdate: () => void;
}) {
  const [data, setData] = useState<ThreadResponse | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const requestId = useRef<string | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const keepAtBottom = useRef(true);
  const olderLoaded = useRef(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    try {
      const result = await request<ThreadResponse>(`/api/admin/whatsapp/${phone}`, { signal });
      if (signal?.aborted) return;
      setData(previous => ({ ...result, messages: mergeMessages(previous?.messages || [], result.messages),
        ...(olderLoaded.current && previous ? { hasMore: previous.hasMore, nextCursor: previous.nextCursor } : {}) }));
    } catch (e) { if (!signal?.aborted) setError(e instanceof Error ? e.message : 'Unable to load messages.'); }
  }, [phone, request]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = setInterval(() => { if (!document.hidden) void refresh(controller.signal); }, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [refresh]);
  useEffect(() => { if (keepAtBottom.current && scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight; }, [data?.messages]);
  const current = data?.conversation || contact;
  const remaining = Math.max(0, 86400000 - (Date.now() - (current?.lastInboundAt || 0)));
  const canReply = remaining > 0 && connection?.sendingReady;
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.trim() || sending || !canReply) return;
    setSending(true); setError('');
    requestId.current ||= crypto.randomUUID();
    try {
      await request(`/api/admin/whatsapp/${phone}/reply`, { method: 'POST', body: JSON.stringify({ text: draft.trim(), requestId: requestId.current }) });
      setDraft(''); requestId.current = null; keepAtBottom.current = true;
      await refresh(); onUpdate();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to send your message.'); }
    finally { setSending(false); }
  };
  const loadOlder = async () => {
    if (!data?.nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    const beforeHeight = scroll.current?.scrollHeight || 0;
    try {
      const result = await request<ThreadResponse>(`/api/admin/whatsapp/${phone}?before=${encodeURIComponent(data.nextCursor)}`);
      olderLoaded.current = true; keepAtBottom.current = false;
      setData(previous => ({ ...result, conversation: previous?.conversation || result.conversation, messages: mergeMessages(result.messages, previous?.messages || []) }));
      requestAnimationFrame(() => { if (scroll.current) scroll.current.scrollTop += scroll.current.scrollHeight - beforeHeight; });
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load older messages.'); }
    finally { setLoadingOlder(false); }
  };
  const toggleStatus = async () => {
    if (!current || updatingStatus) return;
    setUpdatingStatus(true); setError('');
    try {
      await request(`/api/admin/whatsapp/${phone}`, { method: 'PATCH', body: JSON.stringify({ status: current.status === 'resolved' ? 'open' : 'resolved' }) });
      await refresh(); onUpdate();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to update conversation.'); }
    finally { setUpdatingStatus(false); }
  };

  return <div className={styles.threadAndDetails}>
    <section className={styles.thread} aria-label={`Conversation with ${current?.contactName || phone}`}>
      <header className={styles.threadHeader}><button className={`${styles.iconButton} ${styles.mobileBack}`} onClick={onBack} aria-label="Back to conversations"><ArrowLeft size={20} /></button><span className={styles.avatar}>{initials(current?.contactName || phone.slice(-2))}</span><div className={styles.threadTitle}><h2>{current?.contactName || `+${phone}`}</h2><span>+{phone} <i>·</i> WhatsApp</span></div><button className={styles.statusButton} disabled={updatingStatus} onClick={() => void toggleStatus()}>{updatingStatus ? <Loader2 size={14} className={styles.spin} /> : <Check size={14} />}{current?.status === 'resolved' ? 'Reopen' : 'Resolve'}</button><button className={styles.iconButton} onClick={() => setShowDetails(!showDetails)} aria-label="Toggle contact details" aria-expanded={showDetails}><ChevronRight size={19} /></button></header>
      <div className={styles.threadContext}><Smartphone size={13} /><span>Messages from the business app and API, in one history</span></div>
      <div className={styles.messages} ref={scroll} onScroll={() => { const el = scroll.current; if (el) keepAtBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90; }} aria-label="Message history" aria-busy={!data}>
        {!data ? <div className={styles.threadLoading}><Loader2 className={styles.spin} size={23} /><span>Loading messages…</span></div> : <>
          {data.hasMore && <button className={styles.olderButton} onClick={() => void loadOlder()} disabled={loadingOlder}>{loadingOlder ? 'Loading…' : 'Load older messages'}</button>}
          {data.messages.map((message, index) => <div key={message.id}>
            {(index === 0 || day(data.messages[index - 1].timestamp) !== day(message.timestamp)) && <div className={styles.dateDivider}><span>{day(message.timestamp)}</span></div>}
            <MessageBubble message={message} />
          </div>)}
        </>}
      </div>
      {error && <div className={styles.threadError} role="alert"><CircleAlert size={15} /><span>{error}</span><button className={styles.iconButton} aria-label="Dismiss message error" onClick={() => setError('')}><X size={14} /></button></div>}
      <form className={styles.composer} onSubmit={event => void send(event)}>
        <div className={styles.composerHint}><span className={canReply ? styles.onlineDot : styles.pendingDot} />{!connection?.sendingReady ? 'Add the API key to enable replies.' : remaining > 0 ? `Reply window open · ${Math.ceil(remaining / 3600000)}h remaining` : 'Reply window closed · waiting for a new message from this contact'}</div>
        <div className={styles.composerInput}><textarea aria-label="Your reply" placeholder={canReply ? 'Write a message to the community…' : 'Replies will be available when the connection and reply window are ready.'} value={draft} maxLength={4096} disabled={!canReply || sending} onChange={event => { setDraft(event.target.value); requestId.current = null; }} rows={2} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (canReply && !sending && draft.trim()) void send(event); } }} /><button type="submit" className={styles.sendButton} disabled={!canReply || sending || !draft.trim()} aria-label="Send reply">{sending ? <Loader2 size={18} className={styles.spin} /> : <Send size={18} />}</button></div>
        <div className={styles.composerFooter}><span>Replying as YESCA team</span><span>Enter to send · Shift + Enter for a new line</span></div>
      </form>
    </section>
    {showDetails && <aside className={styles.contactDetails} aria-label="Contact details"><div className={styles.detailsHeading}><h3>Contact details</h3><button className={styles.iconButton} onClick={() => setShowDetails(false)} aria-label="Close contact details"><X size={17} /></button></div><span className={`${styles.avatar} ${styles.largeAvatar}`}>{initials(current?.contactName || phone.slice(-2))}</span><h3>{current?.contactName || 'YESCA contact'}</h3><p>+{phone}</p><dl><dt>Conversation</dt><dd>{current?.status === 'resolved' ? 'Resolved' : 'Open'}</dd><dt>Messages</dt><dd>{current?.messageCount || 0}</dd><dt>Unread messages</dt><dd>{current?.unreadCount || 0}</dd><dt>Last received</dt><dd>{current?.lastInboundAt ? `${day(current.lastInboundAt)}, ${clock(current.lastInboundAt)}` : 'No recent inbound message'}</dd></dl><div className={styles.detailsNote}><Inbox size={17} /><p>Opening this conversation preserves its unread state. No read receipt is sent to WhatsApp.</p></div></aside>}
  </div>;
}

function MessageBubble({ message }: { message: InboxMessage }) {
  const outbound = message.direction === 'outbound';
  return <article className={`${styles.messageRow} ${outbound ? styles.outbound : styles.inbound}`}><div className={styles.bubble}>
    {outbound && <span className={styles.messageSource}>{message.source === 'business_app' ? 'WhatsApp Business app' : message.source === 'history' ? 'Imported history' : message.source === 'admin' ? message.actorName || 'YESCA team' : message.source === 'otp' ? 'Verification' : message.source === 'registration' ? 'Registration' : 'WhatsApp API'}</span>}
    {message.type !== 'text' && <span className={styles.messageType}>{message.type === 'template' ? 'Template message' : message.type.replace(/_/g, ' ')}</span>}
    <p>{message.text}</p>
    {message.mediaId && <span className={styles.attachmentNote}>Attachment recorded{message.filename ? ` · ${message.filename}` : ''}</span>}
    {message.error && <span className={styles.deliveryError}>{message.error}</span>}
    <div className={styles.messageMeta}><time dateTime={new Date(message.timestamp).toISOString()}>{clock(message.timestamp)}</time>{outbound && <span title={message.status} className={message.status === 'read' ? styles.readStatus : ''}>{message.status === 'failed' ? <CircleAlert size={13} /> : message.status === 'delivered' || message.status === 'read' ? <CheckCheck size={14} /> : message.status === 'sent' ? <Check size={14} /> : <span>{message.status === 'accepted' ? 'Accepted' : 'Unconfirmed'}</span>}</span>}</div>
  </div></article>;
}
