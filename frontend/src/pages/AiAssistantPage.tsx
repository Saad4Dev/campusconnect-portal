import { useAuth } from "../context/AuthContext";
import { readStored, usePersistentState } from "../lib/storage";
import { DEMO_MODE } from "../lib/demoService";
import { useReducedMotionPreference } from "../lib/viewportMotion";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import { Alert, Button, Grid, Stack, TextField } from "@mui/material";
import {
  Bot,
  FileUp,
  History,
  Loader2,
  Paperclip,
  SendHorizontal,
  X,
  RefreshCcw,
} from "lucide-react";

import { PageHeader } from "../components/PageHeader";
import { Panel } from "../components/Panel";
import { api } from "../lib/api";
import type { AiAnswer } from "../types";

const promptSuggestions = [
  "How is my attendance this semester?",
  "Where can I find my class schedule?",
  "Help me prepare for an internship.",
  "How should I plan my study week?",
];

type ChatMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  liveModel?: boolean;
};

function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 rounded-3xl border border-white/10 bg-white/[0.04] px-4 py-3">
      <span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-emerald-300/10 text-emerald-300">
        <Bot size={16} />
      </span>
      <div className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-emerald-300 [animation-delay:-0.2s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-emerald-300 [animation-delay:-0.1s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-emerald-300" />
      </div>
    </div>
  );
}

/* Keep answers readable and available to assistive technology immediately. */
function TypewriterText({ text }: { text: string; speed?: number }) {
  return <p className="whitespace-pre-wrap text-sm leading-7">{text}</p>;
}

export function AiAssistantPage() {
  const { user } = useAuth();
  const greeting = `Hi ${user?.fullName.trim().split(/\s+/)[0] || "there"}! What would you like to work on today? Ask about attendance, classes, internships or your study plan.`;
  const [prompt, setPrompt] = useState(promptSuggestions[0]);
  const [messages, setMessages] = usePersistentState<ChatMessage[]>(
    `campusconnect_chat_${user?.id}`,
    readStored<ChatMessage[]>(
      user?.id === 101
        ? "campusconnect_chat"
        : `campusconnect_chat_${user?.id}`,
      [
        {
          id: 1,
          role: "assistant",
          content: greeting,
          timestamp: new Date().toISOString(),
        },
      ],
    ),
  );
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [result, setResult] = useState<AiAnswer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotionPreference();

  useEffect(() => {
    const list = messagesRef.current;
    list?.scrollTo({ top: list.scrollHeight, behavior: reducedMotion ? "instant" : "smooth" });
  }, [messages, loading, reducedMotion]);

  const history = useMemo(
    () =>
      messages
        .filter((message) => message.role === "user")
        .reverse()
        .filter(
          (message, index, all) =>
            all.findIndex(
              (other) =>
                other.content.trim().toLowerCase() ===
                message.content.trim().toLowerCase(),
            ) === index,
        )
        .slice(0, 6),
    [messages],
  );

  const askAssistant = async (nextPrompt?: string) => {
    const value = (nextPrompt ?? prompt).trim();
    if (!value || loading) {
      return;
    }

    const userMessage: ChatMessage = {
      id: Date.now(),
      role: "user",
      content: value,
      timestamp: new Date().toISOString(),
    };

    setMessages((current) => [...current, userMessage]);
    setLoading(true);
    setError("");

    try {
      const { data } = await api.post<AiAnswer>("/ai/ask", { prompt: value });
      setResult(data);
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: data.answer,
          timestamp: new Date().toISOString(),
          liveModel: data.liveModel,
        },
      ]);
      setPrompt("");
    } catch {
      setError("Unable to get a response from the assistant right now.");
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          content:
            "I couldn’t complete that request. Please try again in a moment.",
          timestamp: new Date().toISOString(),
          liveModel: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const incoming = Array.from(event.target.files ?? []).map(
      (file) => file.name,
    );
    setSelectedFiles((current) =>
      Array.from(new Set([...current, ...incoming])).slice(0, 5),
    );
    event.target.value = "";
  };

  return (
    <Stack spacing={3}>
      <PageHeader
        eyebrow="A little clarity, whenever you need it"
        title="Your study companion"
        description={
          DEMO_MODE
            ? "Your campus guide for attendance, classes, careers and focused study."
            : "An assistant for explanations, code samples, summaries, and revision support."
        }
        chips={
          <>
            <span className="portal-accent-badge">Campus guidance</span>
            <span className="portal-badge">Conversation history</span>
            <span className="portal-badge">File selection</span>
          </>
        }
      />

      {error ? (
        <Alert
          severity="error"
          sx={{
            borderRadius: 3,
            bgcolor: "rgba(248, 113, 113, 0.1)",
            color: "inherit",
          }}
        >
          {error}
        </Alert>
      ) : null}

      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, lg: 3 }} sx={{ order: { xs: 2, lg: 1 } }}>
          <Panel
            title="Conversation history"
            subtitle="Recent questions you asked the assistant"
          >
            <Stack spacing={1.25}>
              {history.length > 0 ? (
                history.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setPrompt(entry.content)}
                    className="list-card text-left"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl bg-emerald-300/10 text-emerald-300">
                        <History size={16} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {entry.content}
                        </p>
                        <p className="mt-1 text-xs uppercase tracking-[0.25em] text-slate-400">
                          Tap to reuse
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-5 text-sm text-slate-400">
                  Your past prompts will appear here.
                </div>
              )}
            </Stack>
          </Panel>

          <Panel
            title="Uploads"
            subtitle={
              DEMO_MODE
                ? "Preview attachments · File contents aren’t analysed"
                : "Attach notes or screenshots for better answers"
            }
            className="mt-3"
          >
            <label className="flex cursor-pointer items-center gap-3 rounded-3xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-4 text-sm text-slate-300 transition hover:border-emerald-300/20 hover:bg-white/[0.04]">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-300/10 text-emerald-300">
                <FileUp size={18} />
              </span>
              <span className="flex-1">
                <span className="block font-medium text-white">
                  Select files
                </span>
                <span className="block text-xs uppercase tracking-[0.24em] text-slate-400">
                  PDF, images, notes
                </span>
              </span>
              <input
                type="file"
                multiple
                className="hidden"
                onChange={handleFiles}
              />
            </label>

            {selectedFiles.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {selectedFiles.map((file) => (
                  <span
                    key={file}
                    className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200"
                  >
                    {file}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((current) =>
                          current.filter((currentFile) => currentFile !== file),
                        )
                      }
                      className="rounded-full text-slate-400 transition hover:text-white"
                      aria-label={`Remove ${file}`}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-400">
                No files attached yet.
              </p>
            )}
          </Panel>
        </Grid>

        <Grid size={{ xs: 12, lg: 9 }} sx={{ order: { xs: 1, lg: 2 } }}>
          <Panel
            title="Study workspace"
            subtitle={
              result?.liveModel
                ? "Connected assistance"
                : "Campus guidance · your conversations stay on this device"
            }
            action={
              <div className="flex items-center gap-2">
                <span className="portal-badge">
                  {history.length}{" "}
                  {history.length === 1 ? "question" : "questions"}
                </span>
                <span className="portal-accent-badge">
                  {DEMO_MODE
                    ? "Preview experience · Simulated responses"
                    : "Connected assistant"}
                </span>
              </div>
            }
          >
            <div className="chat-workspace flex flex-col rounded-[24px] border border-white/10 bg-slate-950/40">
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-white">
                    CampusConnect companion
                  </p>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">
                    Attendance, schedules, career and study planning
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={() => {
                      setMessages([
                        {
                          id: Date.now(),
                          role: "assistant",
                          content: greeting,
                          timestamp: new Date().toISOString(),
                        },
                      ]);
                      setPrompt(promptSuggestions[0]);
                      setSelectedFiles([]);
                      setResult(null);
                    }}
                    startIcon={<RefreshCcw size={16} />}
                  >
                    New chat
                  </Button>
                </div>
              </div>

              <div
                ref={messagesRef}
                className="chat-messages flex-1 space-y-4 overflow-y-auto px-4 py-4"
                role="log"
                aria-label="Conversation"
                aria-live="polite"
              >
                {messages.map((message) => (
                  <motion.div
                    key={message.id}
                    initial={false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className={
                      message.role === "user"
                        ? "ml-auto max-w-[82%]"
                        : "mr-auto max-w-[82%]"
                    }
                  >
                    <div
                      className={
                        message.role === "user"
                          ? "rounded-[26px] rounded-tr-md border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-slate-50 shadow-[0_14px_40px_rgba(99,214,180,0.08)]"
                          : "rounded-[26px] rounded-tl-md border border-white/10 bg-white/[0.04] px-4 py-3 text-slate-100"
                      }
                    >
                      {message.role === "user" ? (
                        <p className="whitespace-pre-wrap text-sm leading-7">
                          {message.content}
                        </p>
                      ) : (
                        <TypewriterText
                          key={message.id}
                          text={
                            message.content.startsWith("Welcome! In demo mode")
                              ? greeting
                              : message.content
                                  .replace(
                                    /^Demo study companion · scripted response, not a live AI model\.\s*/,
                                    "",
                                  )
                                  .replace(
                                    /\s*Uploaded files are not read or sent to an AI service in demo mode\.$/,
                                    "",
                                  )
                          }
                          speed={12}
                        />
                      )}
                      <div className="mt-2 flex items-center justify-between gap-3 text-[0.65rem] uppercase tracking-[0.24em] text-slate-400">
                        <span>
                          {message.role === "user" ? "You" : "Study companion"}
                        </span>
                        <span>
                          {new Date(message.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}

                {loading ? <TypingIndicator /> : null}
              </div>

              <div className="border-t border-white/10 px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  {promptSuggestions.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPrompt(item)}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-300/20 hover:bg-white/[0.06]"
                    >
                      {item}
                    </button>
                  ))}
                </div>

                {DEMO_MODE && (
                  <p className="mt-3 text-xs text-slate-400">
                    Attachments are listed for reference; file contents aren’t
                    analysed in this preview.
                  </p>
                )}
                <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end">
                  <TextField
                    label="Prompt"
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    multiline
                    minRows={4}
                    fullWidth
                  />
                  <div className="chat-compose-actions flex gap-2 lg:flex-col">
                    <Button
                      component="label"
                      variant="outlined"
                      startIcon={<Paperclip size={16} />}
                    >
                      Attach
                      <input
                        type="file"
                        multiple
                        hidden
                        onChange={handleFiles}
                      />
                    </Button>
                    <Button
                      variant="contained"
                      onClick={() => void askAssistant()}
                      disabled={loading || !prompt.trim()}
                      startIcon={
                        loading ? (
                          <Loader2 className="animate-spin" size={16} />
                        ) : (
                          <SendHorizontal size={16} />
                        )
                      }
                    >
                      {loading ? "Thinking..." : "Send"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </Grid>
      </Grid>
    </Stack>
  );
}
