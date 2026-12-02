"use client";

import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, CircleAlert, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

const STORAGE_KEY = "huginn_setup_preview_v2";
const LEGACY_STORAGE_KEY = "huginn_setup_preview_v1";

const channels = ["Telegram", "Discord"] as const;
const teams = ["All matches", "Brazil", "Nigeria", "Argentina", "England"] as const;
const eventTypes = ["Market status changes", "Live match events", "Market resolution"] as const;

type Channel = (typeof channels)[number];
type Team = string;
type EventType = (typeof eventTypes)[number];
type ChatScope = "Direct messages" | "Groups" | "Both";
type ResponseStyle = "Concise" | "Balanced" | "Detailed";

const chatScopes = ["Direct messages", "Groups", "Both"] as const;
const responseStyles = ["Concise", "Balanced", "Detailed"] as const;
const legacyInterests = ["Football", "Basketball", "Esports", "Other predictions"] as const;

interface SetupPreferences {
  channels: Channel[];
  teams: Team[];
  eventTypes: EventType[];
  chatScope: ChatScope;
  responseStyle: ResponseStyle;
}

interface LegacySetupPreferences {
  channels: Channel[];
  interests: Array<(typeof legacyInterests)[number]>;
  eventTypes: EventType[];
  chatScope: ChatScope;
  responseStyle: ResponseStyle;
}

function contains<T extends string>(values: readonly T[], value: unknown): value is T {
  return values.some((item) => item === value);
}

function toggleItem<T extends string>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

const initialPreferences: SetupPreferences = {
  channels: [],
  teams: ["All matches"],
  eventTypes: ["Live match events", "Market resolution"],
  chatScope: "Both",
  responseStyle: "Balanced",
};

function isSetupPreferences(value: unknown): value is SetupPreferences {
  if (!value || typeof value !== "object") return false;
  const preferences = value as Record<string, unknown>;
  return (
    Array.isArray(preferences.channels) &&
    preferences.channels.every((channel) => contains(channels, channel)) &&
    Array.isArray(preferences.teams) &&
    preferences.teams.every((team) => typeof team === "string" && team.trim().length > 0 && team.length <= 40) &&
    Array.isArray(preferences.eventTypes) &&
    preferences.eventTypes.every((eventType) => contains(eventTypes, eventType)) &&
    contains(chatScopes, preferences.chatScope) &&
    contains(responseStyles, preferences.responseStyle)
  );
}

function isLegacySetupPreferences(value: unknown): value is LegacySetupPreferences {
  if (!value || typeof value !== "object") return false;
  const preferences = value as Record<string, unknown>;
  if (
    !Array.isArray(preferences.channels) ||
    !preferences.channels.every((channel) => contains(channels, channel)) ||
    !Array.isArray(preferences.interests) ||
    !preferences.interests.every((interest) => contains(legacyInterests, interest)) ||
    !Array.isArray(preferences.eventTypes) ||
    !preferences.eventTypes.every((eventType) => contains(eventTypes, eventType)) ||
    !contains(chatScopes, preferences.chatScope) ||
    !contains(responseStyles, preferences.responseStyle)
  ) {
    return false;
  }

  return true;
}

function migrateLegacyPreferences(value: unknown): SetupPreferences | null {
  if (!isLegacySetupPreferences(value)) return null;
  return {
    channels: value.channels,
    teams: value.interests.length > 0 ? ["All matches"] : [],
    eventTypes: value.eventTypes,
    chatScope: value.chatScope,
    responseStyle: value.responseStyle,
  };
}

export function SetupWizard() {
  const [step, setStep] = useState(0);
  const [preferences, setPreferences] = useState<SetupPreferences>(initialPreferences);
  const [customTeam, setCustomTeam] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cloudProfile, setCloudProfile] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        const normalized = isSetupPreferences(parsed) ? parsed : migrateLegacyPreferences(parsed);
        if (!normalized) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrates a saved browser preference error after mount.
          setError("Saved preferences could not be read.");
        } else {
          setPreferences(normalized);
          setSaved(true);
        }
      }
    } catch {
      setError("Could not load preferences from this browser.");
    }

    async function loadCloudProfile() {
      try {
        const response = await fetch("/api/huginn/profile", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (response.status === 401) return;
        const payload: unknown = await response.json();
        if (!response.ok) {
          const message =
            payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
              ? payload.error
              : "Could not load your Huginn profile.";
          throw new Error(message);
        }
        const cloudPreferences =
          payload && typeof payload === "object" && "preferences" in payload
            ? payload.preferences
            : null;
        if (!isSetupPreferences(cloudPreferences)) {
          throw new Error("Huginn returned invalid profile preferences.");
        }
        if (!active) return;
        setPreferences(cloudPreferences);
        setSaved(true);
        setCloudProfile(true);
        setError("");
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudPreferences));
      } catch (cause) {
        if (!active || controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not sync your Huginn profile.");
      }
    }

    void loadCloudProfile();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  function toggleChannel(channel: Channel) {
    setSaved(false);
    setNotice("");
    setError("");
    setPreferences((current) => ({ ...current, channels: toggleItem(current.channels, channel) }));
  }

  function toggleTeam(team: Team) {
    setSaved(false);
    setNotice("");
    setError("");
    setPreferences((current) => {
      if (team === "All matches") {
        return { ...current, teams: current.teams.includes(team) ? [] : [team] };
      }
      const selectedTeams = current.teams.filter((item) => item !== "All matches");
      return { ...current, teams: toggleItem(selectedTeams, team) };
    });
  }

  function addCustomTeam() {
    const team = customTeam.trim().replace(/\s+/g, " ");
    if (!team) return;
    if (team.length > 40) {
      setError("Team names must be 40 characters or fewer.");
      return;
    }
    if (preferences.teams.some((item) => item.toLowerCase() === team.toLowerCase())) {
      setCustomTeam("");
      return;
    }
    setSaved(false);
    setNotice("");
    setError("");
    setPreferences((current) => ({
      ...current,
      teams: [...current.teams.filter((item) => item !== "All matches"), team],
    }));
    setCustomTeam("");
  }

  function toggleEventType(eventType: EventType) {
    setSaved(false);
    setNotice("");
    setError("");
    setPreferences((current) => ({ ...current, eventTypes: toggleItem(current.eventTypes, eventType) }));
  }

  async function clearPreferences() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      setPreferences(initialPreferences);
      setCustomTeam("");
      setStep(0);
      setSaved(false);
      setError("");
      setNotice("Preferences cleared.");
      setCloudProfile(false);
    } catch {
      setError("Could not clear preferences.");
      return;
    }

    try {
      const response = await fetch("/api/huginn/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(initialPreferences),
      });
      if (response.status !== 401 && !response.ok) {
        setError("Cleared in this browser, but could not reset your Huginn profile.");
      } else if (response.ok) {
        setNotice("Preferences cleared from this browser and your Huginn profile.");
      }
    } catch {
      setError("Cleared in this browser, but could not reset your Huginn profile.");
    }
  }

  async function savePreferences() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
      setSaved(true);
      setError("");
      setCloudProfile(false);
      setNotice("Preferences saved in this browser.");
    } catch {
      setSaved(false);
      setNotice("");
      setError("Could not save preferences in this browser.");
      return;
    }

    try {
      const response = await fetch("/api/huginn/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(preferences),
      });
      if (response.status === 401) {
        setNotice("Saved in this browser. Connect a wallet to sync across Huginn chats.");
        return;
      }
      const payload: unknown = await response.json();
      if (!response.ok) {
        const message =
          payload && typeof payload === "object" && "error" in payload && typeof payload.error === "string"
            ? payload.error
            : "Could not save your Huginn profile.";
        throw new Error(message);
      }
      setCloudProfile(true);
      setNotice("Preferences saved to your Huginn profile.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? `Saved in this browser, but not to your Huginn profile: ${cause.message}`
          : "Saved in this browser, but could not sync your Huginn profile.",
      );
    }
  }

  const canContinue =
    step === 0
      ? preferences.channels.length > 0
      : step === 1
        ? preferences.teams.length > 0
        : true;
  const visibleTeams = Array.from(new Set([...teams, ...preferences.teams]));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
      <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="setup-step-title">
        <div className="mb-8">
          <ol className="grid grid-cols-3 gap-3" aria-label="Setup progress">
            {["Channels", "Teams", "Preferences"].map((label, index) => (
              <li key={label}>
                <div
                  className={`mb-2 h-1 rounded-full ${index <= step ? "bg-primary" : "bg-secondary"}`}
                  aria-hidden="true"
                />
                <span className={`text-xs ${index === step ? "text-foreground" : "text-muted-foreground"}`}>
                  {index + 1}. {label}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {step === 0 && (
          <div>
            <h2 id="setup-step-title" className="mb-2 text-2xl font-semibold">Choose your chat apps</h2>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
              Choose where you want match alerts. No account connects in this preview.
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {channels.map((channel) => {
                const selected = preferences.channels.includes(channel);
                return (
                  <button
                    key={channel}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleChannel(channel)}
                    className={`min-h-28 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected ? "border-primary/60 bg-primary/5" : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    <span className="flex items-center justify-between font-semibold">
                      {channel}
                      {selected && <Check className="h-4 w-4 text-primary" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 id="setup-step-title" className="mb-2 text-2xl font-semibold">Choose teams to follow</h2>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
              Select matches or add a team.
            </p>
            <div className="mb-8 flex flex-wrap gap-2">
              {visibleTeams.map((team) => {
                const selected = preferences.teams.includes(team);
                return (
                  <button
                    key={team}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTeam(team)}
                    className={`min-h-11 rounded-xl border px-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      selected ? "border-primary/60 bg-primary/5 text-foreground" : "border-border bg-background text-muted-foreground hover:bg-secondary/40"
                    }`}
                  >
                    {team}
                  </button>
                );
              })}
            </div>
            <div className="mb-8 flex max-w-lg gap-2">
              <label htmlFor="custom-team" className="sr-only">Add a team</label>
              <input
                id="custom-team"
                value={customTeam}
                onChange={(event) => setCustomTeam(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    addCustomTeam();
                  }
                }}
                maxLength={40}
                placeholder="Add a team"
                className="h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Button type="button" variant="outline" onClick={addCustomTeam} disabled={!customTeam.trim()}>
                Add team
              </Button>
            </div>
            <h3 className="mb-3 text-sm font-semibold">Updates you want</h3>
            <div className="space-y-2">
              {eventTypes.map((eventType) => {
                const selected = preferences.eventTypes.includes(eventType);
                return (
                  <button
                    key={eventType}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleEventType(eventType)}
                    className="flex min-h-11 w-full items-center justify-between rounded-xl border border-border bg-background px-4 text-left text-sm hover:bg-secondary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {eventType}
                    <span className={`h-4 w-4 rounded border ${selected ? "border-primary bg-primary" : "border-muted-foreground"}`}>
                      {selected && <Check className="h-4 w-4 text-primary-foreground" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 id="setup-step-title" className="mb-2 text-2xl font-semibold">Set your chat preferences</h2>
            <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
              Choose where Huginn responds and how detailed replies should be.
            </p>
            <fieldset className="mb-7">
              <legend className="mb-3 text-sm font-semibold">Where should Huginn respond?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {chatScopes.map((scope) => (
                  <button
                    key={scope}
                    type="button"
                    aria-pressed={preferences.chatScope === scope}
                    onClick={() => {
                      setPreferences((current) => ({ ...current, chatScope: scope }));
                      setSaved(false);
                      setNotice("");
                      setError("");
                    }}
                    className={`min-h-11 rounded-xl border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      preferences.chatScope === scope ? "border-primary/60 bg-primary/5" : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    {scope}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="mb-7">
              <legend className="mb-3 text-sm font-semibold">Reply detail</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {responseStyles.map((style) => (
                  <button
                    key={style}
                    type="button"
                    aria-pressed={preferences.responseStyle === style}
                    onClick={() => {
                      setPreferences((current) => ({ ...current, responseStyle: style }));
                      setSaved(false);
                      setNotice("");
                      setError("");
                    }}
                    className={`min-h-11 rounded-xl border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      preferences.responseStyle === style ? "border-primary/60 bg-primary/5" : "border-border bg-background hover:bg-secondary/40"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-6 flex items-start gap-2 text-sm text-destructive">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-6 text-sm text-primary">{notice}</p>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <Button
            type="button"
            variant="outline"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0}
          >
            <ChevronLeft />
            Back
          </Button>
          {step < 2 ? (
            <Button
              type="button"
              onClick={() => {
                setError("");
                setStep((current) => Math.min(2, current + 1));
              }}
              disabled={!canContinue}
            >
              Continue
              <ChevronRight />
            </Button>
          ) : (
            <Button type="button" onClick={() => void savePreferences()}>
              Save preferences
            </Button>
          )}
        </div>
      </section>

      <aside className="rounded-3xl border border-border bg-secondary/10 p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">
              {cloudProfile
                ? "Preferences are saved to your Huginn profile and can follow linked chats."
                : "Preferences stay in this browser until you connect a wallet."}
          </p>
        </div>
          {!cloudProfile && (
            <Link
              href="/wallet"
              className="mt-4 inline-flex text-sm font-medium underline underline-offset-4"
            >
              Connect wallet to sync
            </Link>
          )}
          {saved && (
            <button
              type="button"
              onClick={() => void clearPreferences()}
              className="mt-4 text-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear saved preferences
            </button>
          )}
      </aside>
    </div>
  );
}
