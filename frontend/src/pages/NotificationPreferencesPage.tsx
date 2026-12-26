import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Calendar,
  Mail,
  ShieldAlert,
  Smartphone,
  Trash2,
  Unlink,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import {
  createPersonalReminder,
  deletePersonalReminder,
  disconnectGoogleCalendar,
  fetchNotificationPreferences,
  formatIST,
  getGoogleCalendarAuthUrl,
  submitDpdpaDeletionRequest,
  updateNotificationPreferences,
} from "../lib/api";

export default function NotificationPreferencesPage() {
  const { authToken } = useStore();
  const queryClient = useQueryClient();

  const [remTitle, setRemTitle] = useState("");
  const [remDate, setRemDate] = useState("");
  const [deletionReason, setDeletionReason] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["notification-preferences", authToken],
    queryFn: () => fetchNotificationPreferences(authToken ?? ""),
    enabled: Boolean(authToken),
  });

  const toggleMutation = useMutation({
    mutationFn: (patch: Record<string, boolean>) =>
      updateNotificationPreferences(patch, authToken ?? ""),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const createReminderMutation = useMutation({
    mutationFn: () =>
      createPersonalReminder(
        {
          title: remTitle,
          scheduled_date: new Date(remDate).toISOString(),
          sync_to_google_calendar: Boolean(data?.google_calendar_connected),
        },
        authToken ?? ""
      ),
    onSuccess: () => {
      setRemTitle("");
      setRemDate("");
      setStatusMsg("Reminder scheduled in IST (Asia/Kolkata).");
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: (id: string) => deletePersonalReminder(id, authToken ?? ""),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: () => disconnectGoogleCalendar(authToken ?? ""),
    onSuccess: () => {
      setStatusMsg("Google Calendar disconnected and tokens revoked.");
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const deletionMutation = useMutation({
    mutationFn: () => submitDpdpaDeletionRequest(deletionReason, authToken ?? ""),
    onSuccess: () => {
      setDeletionReason("");
      setStatusMsg("Your DPDPA data deletion request has been logged.");
    },
  });

  if (!authToken) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <Bell className="mx-auto h-10 w-10 text-blush" />
        <h1 className="mt-4 text-2xl font-bold text-navy">
          Notification &amp; Privacy Preferences
        </h1>
        <p className="mt-2 text-sm text-ink/75">
          Sign in to manage purchase reminders, Google Calendar sync, and DPDPA
          data controls.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">
        Notifications &amp; Privacy Preferences
      </h1>
      <p className="mt-1 text-sm text-ink/70">
        All reminder schedules run in IST (Asia/Kolkata). Purchase reminders are
        off until you opt in.
      </p>

      {statusMsg && (
        <div className="mt-4 rounded-2xl bg-lavender px-4 py-3 text-sm font-medium text-navy">
          {statusMsg}
        </div>
      )}

      {isLoading || !data ? (
        <div className="mt-8 rounded-2xl bg-lavender/40 p-8 text-center text-sm text-ink/70">
          Loading preferences...
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {/* Consent Toggles */}
          <section className="rounded-3xl border border-blush/15 bg-pure-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-navy">Channel &amp; Reminder Consent</h2>
            <div className="mt-4 space-y-4">
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-lavender/50 p-4">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-5 w-5 text-blush" />
                  <div>
                    <span className="font-bold text-navy text-sm">
                      Purchase-Based Monthly Reminders
                    </span>
                    <p className="text-xs text-ink/70">
                      Opt-in reminders -3 days before, on the day, and +3 days
                      after your monthly purchase anniversary (IST).
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={data.consent.purchase_reminders_enabled}
                  onChange={(e) =>
                    toggleMutation.mutate({
                      purchase_reminders_enabled: e.target.checked,
                    })
                  }
                  className="h-5 w-5 rounded border-blush/40 text-blush"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-lavender/50 p-4">
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 text-blush" />
                  <div>
                    <span className="font-bold text-navy text-sm">
                      Email Notifications (Resend)
                    </span>
                    <p className="text-xs text-ink/70">
                      Order receipts, shipping updates, and refill reminders.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={data.consent.email_enabled}
                  onChange={(e) =>
                    toggleMutation.mutate({ email_enabled: e.target.checked })
                  }
                  className="h-5 w-5 rounded border-blush/40 text-blush"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl bg-lavender/50 p-4">
                <div className="flex items-start gap-3">
                  <Smartphone className="mt-0.5 h-5 w-5 text-blush" />
                  <div>
                    <span className="font-bold text-navy text-sm">
                      Browser Push Notifications (FCM)
                    </span>
                    <p className="text-xs text-ink/70">
                      Receive gentle refill alerts with one-click Buy Again.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={data.consent.fcm_push_enabled}
                  onChange={(e) =>
                    toggleMutation.mutate({ fcm_push_enabled: e.target.checked })
                  }
                  className="h-5 w-5 rounded border-blush/40 text-blush"
                />
              </label>
            </div>
          </section>

          {/* Google Calendar One-Way Sync */}
          <section className="rounded-3xl border border-blush/15 bg-pure-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
                  <Calendar className="h-5 w-5 text-blush" />
                  Google Calendar Sync
                </h2>
                <p className="mt-1 text-xs text-ink/70">
                  One-way sync (HappiHer &rarr; Google Calendar) using minimal{" "}
                  <code>calendar.events</code> scope.
                </p>
              </div>

              {data.google_calendar_connected ? (
                <button
                  type="button"
                  onClick={() => disconnectMutation.mutate()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Disconnect Google Calendar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const url = await getGoogleCalendarAuthUrl(authToken);
                      window.location.href = url;
                    } catch (err) {
                      setStatusMsg((err as Error).message);
                    }
                  }}
                  className="rounded-full bg-navy px-5 py-2 text-xs font-semibold text-pure-white hover:bg-blush"
                >
                  Connect Google Calendar
                </button>
              )}
            </div>

            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                createReminderMutation.mutate();
              }}
              className="mt-5 grid gap-3 sm:grid-cols-[1fr_220px_auto]"
            >
              <input
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title (e.g., Restock Night Pads)"
                className="rounded-xl border border-blush/25 px-3.5 py-2 text-sm"
              />
              <input
                required
                type="datetime-local"
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
                className="rounded-xl border border-blush/25 px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={createReminderMutation.isPending}
                className="rounded-full bg-blush px-5 py-2 text-xs font-semibold text-pure-white hover:bg-navy"
              >
                Add Reminder
              </button>
            </form>

            {data.reminders.length > 0 && (
              <ul className="mt-5 divide-y divide-blush/10 border-t border-blush/15">
                {data.reminders.map((rem) => (
                  <li
                    key={rem.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-navy">
                        {formatIST(rem.scheduled_date)}
                      </span>{" "}
                      <span className="rounded-full bg-lavender px-2 py-0.5 text-[11px] font-medium text-blush">
                        {rem.channel}
                      </span>
                      {rem.google_event_id && (
                        <span className="ml-2 text-xs text-emerald-700">
                          Synced to Calendar
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteReminderMutation.mutate(rem.id)}
                      aria-label="Delete reminder"
                      className="rounded-full p-1.5 text-ink/50 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* In-App Notifications */}
          {data.in_app_notifications.length > 0 && (
            <section className="rounded-3xl border border-blush/15 bg-lavender/40 p-6">
              <h2 className="text-lg font-bold text-navy">Recent Alerts</h2>
              <div className="mt-4 space-y-3">
                {data.in_app_notifications.map((n) => (
                  <div
                    key={n.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-pure-white p-4 shadow-sm"
                  >
                    <div>
                      <h3 className="text-sm font-bold text-navy">{n.title}</h3>
                      <p className="text-xs text-ink/75">{n.body}</p>
                    </div>
                    {n.action_url && (
                      <Link
                        to={n.action_url}
                        className="rounded-full bg-blush px-4 py-1.5 text-xs font-semibold text-pure-white hover:bg-navy"
                      >
                        Buy Again
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* DPDPA Data Deletion */}
          <section className="rounded-3xl border border-rose-200 bg-rose-50/60 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-rose-900">
              <ShieldAlert className="h-5 w-5 text-rose-600" />
              DPDPA 2023 Account &amp; Data Deletion Request
            </h2>
            <p className="mt-1 text-xs text-rose-800/80">
              Under India&apos;s Digital Personal Data Protection Act, 2023, you
              may request deletion of your account and personal data.
            </p>
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                deletionMutation.mutate();
              }}
              className="mt-3 flex flex-col gap-3 sm:flex-row"
            >
              <input
                value={deletionReason}
                onChange={(e) => setDeletionReason(e.target.value)}
                placeholder="Optional reason..."
                className="flex-1 rounded-xl border border-rose-200 bg-pure-white px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={deletionMutation.isPending}
                className="rounded-full bg-rose-700 px-5 py-2 text-xs font-semibold text-pure-white hover:bg-rose-800"
              >
                Request Data Deletion
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
