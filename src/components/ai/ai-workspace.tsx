
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useChat } from "@ai-sdk/react";
import { useLocale, useTranslations } from "next-intl";
import { WidgetIcon } from "@solar-icons/react/linear/widget";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { MarkdownMessage } from "@/components/ai/markdown-message";
import { AIActionCenter } from "@/components/ai/ai-action-center";
import { AIMemoryCenter } from "@/components/ai/ai-memory-center";
import { AIKnowledgeCenter } from "@/components/ai/ai-knowledge-center";
import { AISettingsCenter } from "@/components/ai/ai-settings-center";
import { AIQualityCenter } from "@/components/ai/ai-quality-center";

type Conversation = {
  id: string;
  title: string;
  provider: string;
  model: string;
  created_at: string;
  updated_at: string;
  last_message_at: string;
};

type AIWorkspaceProps = { providerConfigured: boolean };
type ConversationPayload = { conversation: Conversation };
type AIModelOption = { provider: "groq" | "google" | "bazaarlink" | "bazaarlink"; providerLabel: string; model: string; label: string };
type HistoryPayload = { conversation: Conversation; messages: UIMessage[] };

function textOf(message: UIMessage) {
  return message.parts.filter((part) => part.type === "text").map((part) => part.text).join("");
}

function timeOf(value: string, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  } catch {
    return "";
  }
}

export function AIWorkspace({ providerConfigured }: AIWorkspaceProps) {
  const t = useTranslations("AIAssistant");
  const currentLocale = useLocale();
  const locale = currentLocale === "id" ? "id-ID" : "en-US";
  const isIndonesian = currentLocale === "id";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [workspaceMode, setWorkspaceMode] = useState<"chat" | "actions" | "memory" | "knowledge" | "settings" | "quality">("chat");
  const [availableModels, setAvailableModels] = useState<AIModelOption[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<"groq" | "google" | "bazaarlink">("groq");
  const [selectedModel, setSelectedModel] = useState("openai/gpt-oss-120b");
  const [historySearch, setHistorySearch] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [todayStart] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const historyRequestRef = useRef(0);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/ai/conversations", { cache: "no-store" });
    if (!response.ok) throw new Error("history");
    const payload = (await response.json()) as { conversations: Conversation[] };
    const nextConversations = payload.conversations ?? [];
    setConversations(nextConversations);
    return nextConversations;
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/ai/providers", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("providers");
        const payload = await response.json() as { models: AIModelOption[]; defaultSelection: { provider: "groq" | "google" | "bazaarlink" | "bazaarlink"; model: string } | null };
        if (!mounted) return;
        const models = payload.models ?? [];
        setAvailableModels(models);
        if (payload.defaultSelection) {
          setSelectedProvider(payload.defaultSelection.provider);
          setSelectedModel(payload.defaultSelection.model);
        } else if (models[0]) {
          setSelectedProvider(models[0].provider);
          setSelectedModel(models[0].model);
        }
      })
      .catch(() => { if (mounted) setAvailableModels([]); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/ai/conversations", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("history");
        const payload = (await response.json()) as { conversations: Conversation[] };
        if (mounted) setConversations(payload.conversations ?? []);
      })
      .catch(() => { if (mounted) setError(t("historyLoadFailed")); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [t]);

  const createConversation = useCallback(async (prompt?: string) => {
    historyRequestRef.current += 1;
    setCreating(true);
    setError("");
    try {
      const response = await fetch("/api/ai/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: t("newConversation"), provider: selectedProvider, model: selectedModel }),
      });
      if (!response.ok) throw new Error("create");
      const payload = (await response.json()) as ConversationPayload;
      setConversations((current) => [payload.conversation, ...current]);
      setActive(payload.conversation);
      setInitialMessages([]);
      setPendingPrompt(prompt?.trim() ? prompt.trim() : null);
    } catch {
      setError(t("conversationCreateFailed"));
    } finally {
      setCreating(false);
    }
  }, [selectedProvider, selectedModel, t]);

  const openConversation = useCallback(async (item: Conversation) => {
    const requestId = ++historyRequestRef.current;
    setPendingPrompt(null);
    setLoadingHistory(true);
    setError("");
    try {
      const response = await fetch("/api/ai/conversations/" + item.id, { cache: "no-store" });
      if (!response.ok) throw new Error("history");
      const payload = (await response.json()) as HistoryPayload;
      if (requestId !== historyRequestRef.current) return;
      setActive(payload.conversation);
      setSelectedProvider(payload.conversation.provider as "groq" | "google" | "bazaarlink" | "bazaarlink");
      setSelectedModel(payload.conversation.model);
      setInitialMessages(payload.messages ?? []);
    } catch {
      if (requestId === historyRequestRef.current) setError(t("historyLoadFailed"));
    } finally {
      if (requestId === historyRequestRef.current) setLoadingHistory(false);
    }
  }, [t]);

  const deleteConversation = useCallback(async () => {
    if (!active || deleting) return;
    historyRequestRef.current += 1;
    setDeleting(true);
    try {
      const response = await fetch("/api/ai/conversations/" + active.id, { method: "DELETE" });
      if (!response.ok) throw new Error("delete");
      setConversations((current) => current.filter((item) => item.id !== active.id));
      setActive(null);
      setInitialMessages([]);
    } catch {
      setError(t("conversationDeleteFailed"));
    } finally {
      setDeleting(false);
    }
  }, [active, deleting, t]);

  const filteredConversations = useMemo(() => {
    const query = historySearch.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((item) => item.title.toLowerCase().includes(query));
  }, [conversations, historySearch]);

  const groupedConversations = useMemo(() => {
    const day = 86_400_000;
    const buckets: { key: string; label: string; items: Conversation[] }[] = [
      { key: "today", label: isIndonesian ? "Hari ini" : "Today", items: [] },
      { key: "yesterday", label: isIndonesian ? "Kemarin" : "Yesterday", items: [] },
      { key: "week", label: isIndonesian ? "7 hari terakhir" : "Previous 7 days", items: [] },
      { key: "older", label: isIndonesian ? "Lebih lama" : "Older", items: [] },
    ];
    for (const item of filteredConversations) {
      const age = todayStart - new Date(item.last_message_at).getTime();
      const index = age <= 0 ? 0 : age <= day ? 1 : age <= 7 * day ? 2 : 3;
      buckets[index].items.push(item);
    }
    return buckets.filter((bucket) => bucket.items.length > 0);
  }, [filteredConversations, isIndonesian, todayStart]);

  const changeModel = useCallback(async (provider: "groq" | "google" | "bazaarlink" | "bazaarlink", model: string) => {
    if (active) {
      try {
        const response = await fetch("/api/ai/conversations/" + active.id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, model }),
        });
        const payload = await response.json() as ConversationPayload;
        if (!response.ok || !payload.conversation) throw new Error("model");
        setActive(payload.conversation);
        setConversations((current) => current.map((item) => item.id === active.id ? payload.conversation : item));
      } catch {
        setError(isIndonesian ? "Model AI gagal diubah." : "The AI model could not be changed.");
        return;
      }
    }
    setSelectedProvider(provider);
    setSelectedModel(model);
  }, [active, isIndonesian]);

  const saveConversationTitle = useCallback(async (id: string) => {
    const title = renameTitle.trim();
    if (!title || title.length > 120) return;
    try {
      const response = await fetch("/api/ai/conversations/" + id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      const payload = await response.json() as ConversationPayload;
      if (!response.ok || !payload.conversation) throw new Error("rename");
      setConversations((current) => current.map((item) => item.id === id ? payload.conversation : item));
      setActive((current) => current?.id === id ? payload.conversation : current);
      setRenamingId(null);
      setRenameTitle("");
    } catch {
      setError(isIndonesian ? "Nama percakapan gagal diperbarui." : "Conversation title could not be updated.");
    }
  }, [renameTitle, isIndonesian]);

  return (
    <main className="content ai-workspace-page">
      <header className="ai-toolbar">
        <h1 className="ai-toolbar-title">{t("title")}</h1>
        <div className="ai-workspace-tabs" role="tablist" aria-label={isIndonesian ? "Mode AI Workspace" : "AI Workspace modes"}>
          <button type="button" role="tab" aria-selected={workspaceMode === "chat"} className={workspaceMode === "chat" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("chat")}>
            {isIndonesian ? "Percakapan" : "Chat"}
          </button>
          <button type="button" role="tab" aria-selected={workspaceMode === "actions"} className={workspaceMode === "actions" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("actions")} disabled={!providerConfigured}>
            AI Action Center
          </button>
          <button type="button" role="tab" aria-selected={workspaceMode === "memory"} className={workspaceMode === "memory" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("memory")}>
            {isIndonesian ? "Ingatan AI" : "AI Memory"}
          </button>
          <button type="button" role="tab" aria-selected={workspaceMode === "knowledge"} className={workspaceMode === "knowledge" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("knowledge")}>
            Knowledge Base
          </button>
          <button type="button" role="tab" aria-selected={workspaceMode === "settings"} className={workspaceMode === "settings" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("settings")}>
            {isIndonesian ? "Pengaturan" : "Settings"}
          </button>
          <button type="button" role="tab" aria-selected={workspaceMode === "quality"} className={workspaceMode === "quality" ? "ai-workspace-tab is-active" : "ai-workspace-tab"} onClick={() => setWorkspaceMode("quality")}>
            {isIndonesian ? "Evaluasi AI" : "AI Evaluation"}
          </button>
        </div>
        <div className="ai-provider-chip">
          <span className={"ai-provider-dot" + (providerConfigured ? " is-ready" : "")} />
          <select
            aria-label={isIndonesian ? "Penyedia AI" : "AI provider"}
            value={selectedProvider}
            disabled={!availableModels.length}
            onChange={(event) => {
              const provider = event.target.value as "groq" | "google" | "bazaarlink" | "bazaarlink";
              const next = availableModels.find((item) => item.provider === provider);
              if (next) void changeModel(provider, next.model);
            }}
          >
            {[...new Map(availableModels.map((item) => [item.provider, item.providerLabel])).entries()].map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          <select
            aria-label={isIndonesian ? "Model AI" : "AI model"}
            value={selectedModel}
            disabled={!availableModels.length}
            onChange={(event) => void changeModel(selectedProvider, event.target.value)}
          >
            {availableModels.filter((item) => item.provider === selectedProvider).map((item) => (
              <option key={item.model} value={item.model}>{item.label}</option>
            ))}
          </select>
        </div>
      </header>

      {!providerConfigured && (
        <section className="ai-setup-banner" role="status">
          <div className="ai-setup-icon"><CodeIcon size={19} /></div>
          <div className="ai-setup-copy">
            <strong>{t("providerMissingTitle")}</strong>
            <p>{t("providerMissingDescription")}</p>
            <code>GROQ_API_KEY · GOOGLE_GENERATIVE_AI_API_KEY</code>
          </div>
        </section>
      )}

      {workspaceMode === "chat" ? (
      <section className="ai-workspace-layout">
        <aside className="ai-history-panel" aria-label={t("history")}>
          <div className="ai-history-toolbar">
            <input
              className="ai-history-search"
              type="search"
              value={historySearch}
              onChange={(event) => setHistorySearch(event.target.value)}
              placeholder={isIndonesian ? "Cari percakapan…" : "Search conversations…"}
              aria-label={isIndonesian ? "Cari percakapan" : "Search conversations"}
            />
            <button type="button" className="ai-icon-button ai-compose-button" onClick={() => void createConversation()} disabled={creating} aria-label={t("newChat")} title={t("newChat")}>
              <WidgetIcon size={18} />
            </button>
          </div>
          {error && <p className="ai-inline-error">{error}</p>}
          <div className="ai-history-list">
            {loading ? <div className="ai-history-loading">{t("loadingHistory")}</div> :
              groupedConversations.length ? groupedConversations.map((group) => (
                <section className="ai-history-group" key={group.key}>
                  <h3 className="ai-history-group-label">{group.label}</h3>
                  {group.items.map((item) => (
                    <ConversationRow
                      key={item.id}
                      item={item}
                      isActive={active?.id === item.id}
                      isRenaming={renamingId === item.id}
                      renameTitle={renameTitle}
                      locale={locale}
                      isIndonesian={isIndonesian}
                      onOpen={openConversation}
                      onStartRename={(target) => { setRenamingId(target.id); setRenameTitle(target.title); }}
                      onRenameChange={setRenameTitle}
                      onRenameSubmit={saveConversationTitle}
                      onRenameCancel={() => setRenamingId(null)}
                    />
                  ))}
                </section>
              )) : <div className="ai-history-empty">{historySearch.trim() ? (isIndonesian ? "Tidak ada percakapan yang cocok." : "No matching conversations.") : t("noHistory")}</div>}
          </div>
          <div className="ai-history-footnote">{t("privateHistory")}</div>
        </aside>

        <div className="ai-chat-panel">
          {loadingHistory ? <div className="ai-chat-loading">{t("loadingConversation")}</div> :
            active ? (
              <ChatSession
                key={active.id}
                conversation={active}
                initialMessages={initialMessages}
                providerConfigured={providerConfigured}
                onFinish={async () => {
                  try {
                    const updated = await refresh();
                    const refreshedActive = updated.find((item) => item.id === active.id);
                    if (refreshedActive) setActive(refreshedActive);
                  } catch {
                    setError(t("historyLoadFailed"));
                  }
                }}
                onDelete={deleteConversation}
                deleting={deleting}
                locale={locale}
                initialPrompt={pendingPrompt}
                onPromptConsumed={() => setPendingPrompt(null)}
              />
            ) : (
              <div className="ai-welcome">
                <div className="ai-welcome-mark"><CodeIcon size={25} /></div>
                <span className="ai-eyebrow">{t("welcomeEyebrow")}</span>
                <h2>{t("emptyTitle")}</h2>
                <p>{t("emptyDescription")}</p>
                <button type="button" className="ai-primary-button" onClick={() => void createConversation()} disabled={creating}>
                  <WidgetIcon size={17} />
                  {creating ? t("creating") : t("startChat")}
                </button>
                <div className="ai-suggestions">
                  {[t("suggestionOne"), t("suggestionTwo"), t("suggestionThree")].map((text) => (
                    <button type="button" key={text} disabled={creating || !providerConfigured} onClick={() => void createConversation(text)}>
                      <strong>{t("suggestionTitle")}</strong>
                      <span>{text}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
        </div>
      </section>
      ) : (
        <div className="ai-tab-body">
          {workspaceMode === "actions" ? <AIActionCenter locale={locale} /> : workspaceMode === "memory" ? <AIMemoryCenter locale={locale} /> : workspaceMode === "knowledge" ? <AIKnowledgeCenter locale={locale} /> : workspaceMode === "settings" ? <AISettingsCenter locale={locale} onSaved={(provider, model) => { setSelectedProvider(provider); setSelectedModel(model); }} /> : <AIQualityCenter locale={locale} />}
          <p className="ai-privacy-note">{t("privacyNote")}</p>
        </div>
      )}
    </main>
  );
}

type ConversationRowProps = {
  item: Conversation;
  isActive: boolean;
  isRenaming: boolean;
  renameTitle: string;
  locale: string;
  isIndonesian: boolean;
  onOpen: (item: Conversation) => void;
  onStartRename: (item: Conversation) => void;
  onRenameChange: (value: string) => void;
  onRenameSubmit: (id: string) => void;
  onRenameCancel: () => void;
};

function ConversationRow({ item, isActive, isRenaming, renameTitle, locale, isIndonesian, onOpen, onStartRename, onRenameChange, onRenameSubmit, onRenameCancel }: ConversationRowProps) {
  return (
    <div className="ai-history-item-row">
      {isRenaming ? (
        <form className="ai-history-rename-form" onSubmit={(event) => { event.preventDefault(); onRenameSubmit(item.id); }}>
          <input value={renameTitle} onChange={(event) => onRenameChange(event.target.value)} maxLength={120} autoFocus aria-label={isIndonesian ? "Nama percakapan" : "Conversation title"} />
          <button type="submit" aria-label={isIndonesian ? "Simpan nama" : "Save title"}>✓</button>
          <button type="button" aria-label={isIndonesian ? "Batal" : "Cancel"} onClick={onRenameCancel}>×</button>
        </form>
      ) : (
        <>
          <button type="button" className={"ai-history-item" + (isActive ? " is-active" : "")} onClick={() => onOpen(item)}>
            <span className="ai-history-item-copy">
              <strong>{item.title}</strong>
              <small>{timeOf(item.last_message_at, locale)}</small>
            </span>
          </button>
          <button
            type="button"
            className="ai-history-rename"
            aria-label={isIndonesian ? "Ubah nama percakapan" : "Rename conversation"}
            onClick={() => onStartRename(item)}
          >✎</button>
        </>
      )}
    </div>
  );
}

type ChatSessionProps = {
  conversation: Conversation;
  initialMessages: UIMessage[];
  providerConfigured: boolean;
  onFinish: () => void;
  onDelete: () => void;
  deleting: boolean;
  locale: string;
  initialPrompt: string | null;
  onPromptConsumed: () => void;
};

function ChatSession({ conversation, initialMessages, providerConfigured, onFinish, onDelete, deleting, locale, initialPrompt, onPromptConsumed }: ChatSessionProps) {
  const t = useTranslations("AIAssistant");
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<Record<string, number>>({});
  const [feedbackBusy, setFeedbackBusy] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/ai/chat",
    body: { conversationId: conversation.id },
  }), [conversation.id]);

  const { messages, sendMessage, status, error, stop, clearError } = useChat({
    id: conversation.id,
    messages: initialMessages,
    transport,
    onFinish,
  });

  const busy = status === "submitted" || status === "streaming";
  const promptSentRef = useRef(false);

  useEffect(() => {
    if (!initialPrompt || promptSentRef.current || !providerConfigured) return;
    promptSentRef.current = true;
    onPromptConsumed();
    void sendMessage({ text: initialPrompt });
  }, [initialPrompt, providerConfigured, sendMessage, onPromptConsumed]);

  const suggestions = [t("suggestionOne"), t("suggestionTwo"), t("suggestionThree")];

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = input.trim();
    if (!value || busy || !providerConfigured) return;
    setInput("");
    clearError();
    await sendMessage({ text: value });
  }

  async function rateAnswer(message: UIMessage, rating: 1 | -1) {
    const messageText = textOf(message).trim().slice(0, 20000);
    if (!messageText || feedbackBusy) return;
    setFeedbackBusy(message.id);
    setFeedbackNotice("");
    try {
      const response = await fetch("/api/ai/evaluations", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: conversation.id, messageText, rating }),
      });
      if (!response.ok) throw new Error("feedback");
      setFeedback((current) => ({ ...current, [message.id]: rating }));
      setFeedbackNotice(locale.startsWith("id") ? "Terima kasih atas penilaianmu." : "Thanks for your feedback.");
    } catch {
      setFeedbackNotice(locale.startsWith("id") ? "Penilaian gagal disimpan." : "Feedback could not be saved.");
    } finally { setFeedbackBusy(null); }
  }

  return (
    <div className="ai-chat-session">
      <div className="ai-chat-header">
        <div className="ai-chat-title-wrap">
          <div className="ai-chat-avatar"><CodeIcon size={17} /></div>
          <div><strong>{conversation.title}</strong><span>{conversation.provider === "google" ? "Google Gemini" : conversation.provider === "bazaarlink" ? "BazaarLink" : "Groq"} · {conversation.model}</span></div>
        </div>
        <div className="ai-chat-actions">
          {busy && <button type="button" className="ai-text-button" onClick={stop}>{t("stop")}</button>}
          <button type="button" className="ai-text-button" onClick={onDelete} disabled={deleting}>
            {deleting ? t("deleting") : t("deleteConversation")}
          </button>
        </div>
      </div>

      <div className="ai-message-list" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="ai-session-empty">
            <div className="ai-welcome-mark"><CodeIcon size={22} /></div>
            <h2>{t("sessionEmptyTitle")}</h2>
            <p>{t("sessionEmptyDescription")}</p>
            <div className="ai-suggestions">
              {suggestions.map((text) => (
                <button type="button" key={text} disabled={busy || !providerConfigured} onClick={() => void sendMessage({ text })}>
                  <strong>{t("suggestionTitle")}</strong>
                  <span>{text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : messages.map((message) => (
          <article className={"ai-message ai-message-" + message.role} key={message.id}>
            <div className="ai-message-avatar">{message.role === "assistant" ? <CodeIcon size={15} /> : "K"}</div>
            <div className="ai-message-body">
              <div className="ai-message-meta">
                <strong>{message.role === "assistant" ? t("assistantName") : t("you")}</strong>
              </div>
              <div className="ai-message-content">
                {message.role === "assistant" ? <MarkdownMessage content={textOf(message)} /> : textOf(message)}
                {message.role === "assistant" && status === "streaming" && message.id === messages.at(-1)?.id && <span className="ai-stream-cursor" aria-hidden="true" />}
              </div>
              {message.role === "assistant" && status !== "streaming" && textOf(message).trim() && (
                <div className="ai-message-feedback" aria-label={locale.startsWith("id") ? "Nilai jawaban AI" : "Rate AI response"}>
                  <span>{locale.startsWith("id") ? "Apakah jawaban ini membantu?" : "Was this answer helpful?"}</span>
                  <button type="button" className={feedback[message.id] === 1 ? "is-selected" : ""} onClick={() => void rateAnswer(message, 1)} disabled={feedbackBusy === message.id} aria-pressed={feedback[message.id] === 1} aria-label={locale.startsWith("id") ? "Jawaban membantu" : "Helpful answer"}>👍</button>
                  <button type="button" className={feedback[message.id] === -1 ? "is-selected" : ""} onClick={() => void rateAnswer(message, -1)} disabled={feedbackBusy === message.id} aria-pressed={feedback[message.id] === -1} aria-label={locale.startsWith("id") ? "Jawaban kurang tepat" : "Not helpful"}>👎</button>
                </div>
              )}
            </div>
          </article>
        ))}
        {busy && messages.at(-1)?.role === "user" && <div className="ai-thinking"><span /><span /><span />{t("thinking")}</div>}
      </div>

      {feedbackNotice && <p className="ai-feedback-notice" role="status">{feedbackNotice}</p>}

      {error && (
        <div className="ai-chat-error" role="alert">
          <span>{error.message || t("responseFailed")}</span>
          <button type="button" onClick={clearError}>{t("dismiss")}</button>
        </div>
      )}

      <div className="ai-composer-wrap">
        <form className="ai-composer" onSubmit={(event) => void submit(event)}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={providerConfigured ? t("composerPlaceholder") : t("providerUnavailablePlaceholder")}
            rows={1}
            maxLength={10000}
            disabled={!providerConfigured || busy}
            aria-label={t("composerPlaceholder")}
          />
          <button type="submit" className="ai-send-button" disabled={!input.trim() || busy || !providerConfigured} aria-label={t("sendMessage")} title={t("sendMessage")}>
            <AltArrowRightIcon size={17} />
          </button>
        </form>
        <div className="ai-composer-meta">
          <span>{t("composerHint")}</span>
          <span className="ai-character-count">{input.length.toLocaleString(locale)} / 10.000</span>
        </div>
        <p className="ai-privacy-note">{t("privacyNote")}</p>
      </div>
    </div>
  );
}
