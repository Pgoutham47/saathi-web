"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Field, Select } from "@/components/controls";
import { StaffMessage, StaffShell } from "@/components/staff-shell";
import { Button, Card, ErrorText, Notice, SectionTitle } from "@/components/ui";
import { useLanguage } from "@/i18n/language";
import { api, ApiError } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { DISTRICTS, districtName, inputClass, useStaff } from "../../desk/desk-ui";
import { chooseFederation } from "../../federation/use-federation";

interface Federation {
  id: string;
  code: string;
  name: string;
  district: string | null;
}

/**
 * Admin: every federation, adding one, and linking a federation login to it. Opening one shows that federation's
 * own dashboard. Staff tools are in English for now.
 */
export default function FederationsAdminPage() {
  const router = useRouter();
  const { t, ready } = useLanguage();
  const me = useStaff("admin");
  const [rows, setRows] = useState<Federation[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [federation, setFederation] = useState({ code: "", name: "", district: "" });
  const [member, setMember] = useState({ email: "", federationCode: "" });

  const load = useCallback(async () => {
    try {
      setRows((await api<{ federations: Federation[] }>("/federation/admin/federations")).federations);
    } catch (e) {
      setError(t(errorKey(e)));
    }
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (me) void load();
  }, [me, load]);

  async function save(action: () => Promise<string>, byStatus: Partial<Record<number, string>> = {}) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await action());
      await load();
    } catch (e) {
      setError((e instanceof ApiError && byStatus[e.status]) || t(errorKey(e)));
    } finally {
      setBusy(false);
    }
  }

  function open(code: string) {
    chooseFederation(code);
    router.push("/federation");
  }

  if (!me || !ready) return <StaffMessage me={me} />;
  const list = rows ?? [];

  return (
    <StaffShell me={me}>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Federations</h1>
        <p className="text-ink-soft">Every federation on Saathi. Open one to see its groups and helpers as it does.</p>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
      {message && (
        <Notice tone="success" role="status">
          <p>{message}</p>
        </Notice>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <Card className="flex min-w-0 flex-col gap-4 p-0">
          <div className="px-5 pt-5">
            <SectionTitle detail={`${list.length}`}>All federations</SectionTitle>
          </div>
          {rows && list.length === 0 && <p className="px-5 pb-5 text-ink-soft">None yet. Add the first one here.</p>}
          {list.length > 0 && (
            <ul className="flex flex-col divide-y divide-line border-t border-line">
              {list.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3">
                  <span className="min-w-0 flex-1 font-semibold">{f.name}</span>
                  <span className="text-sm text-ink-soft">{f.district ? districtName(f.district) : "State-level"}</span>
                  <code className="rounded-md bg-paper px-1.5 py-0.5 text-xs text-ink-soft">{f.code}</code>
                  <Button size="sm" variant="secondary" className="!w-auto" onClick={() => open(f.code)}>
                    Open dashboard
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="flex flex-col gap-4">
            <SectionTitle as="h3">Add a federation</SectionTitle>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void save(
                  async () => {
                    await api("/federation/admin/federations", { method: "POST", body: { ...federation, district: federation.district || null } });
                    setFederation({ code: "", name: "", district: "" });
                    return `Added ${federation.name}.`;
                  },
                  { 409: "A federation already has that code." },
                );
              }}
            >
              <Field label="Code">
                <input
                  required
                  pattern="[a-z0-9-]{2,60}"
                  title="Lowercase letters, numbers and dashes"
                  value={federation.code}
                  onChange={(e) => setFederation({ ...federation, code: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <Field label="Name">
                <input required minLength={2} value={federation.name} onChange={(e) => setFederation({ ...federation, name: e.target.value })} className={inputClass} />
              </Field>
              <Field label="District">
                <Select
                  value={federation.district}
                  onChange={(district) => setFederation({ ...federation, district })}
                  title="District"
                  options={[{ value: "", label: "State-level" }, ...DISTRICTS.map(([k, name]) => ({ value: k, label: name }))]}
                />
              </Field>
              <Button type="submit" size="md" disabled={busy}>
                Add federation
              </Button>
            </form>
          </Card>

          <Card className="flex flex-col gap-4">
            <SectionTitle as="h3">Link a federation login</SectionTitle>
            <p className="text-sm text-ink-soft">The login must already exist with the federation role.</p>
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void save(
                  async () => {
                    await api("/federation/admin/members", { method: "POST", body: member });
                    setMember({ email: "", federationCode: member.federationCode });
                    return `Linked ${member.email}.`;
                  },
                  { 404: "No federation login with that email." },
                );
              }}
            >
              <Field label="Email">
                <input required type="email" value={member.email} onChange={(e) => setMember({ ...member, email: e.target.value })} className={inputClass} />
              </Field>
              <Field label="Federation">
                <Select
                  required
                  value={member.federationCode}
                  onChange={(federationCode) => setMember({ ...member, federationCode })}
                  placeholder="Choose a federation"
                  title="Federation"
                  options={list.map((f) => ({ value: f.code, label: f.name }))}
                />
              </Field>
              <Button type="submit" size="md" disabled={busy || !member.federationCode}>
                Link login
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </StaffShell>
  );
}
