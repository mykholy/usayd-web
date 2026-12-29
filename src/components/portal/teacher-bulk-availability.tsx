"use client";
import { useState, type FormEvent } from "react";
import { Alert, Button, Card, SelectField } from "@/components/ui/primitives";
import type { Locale } from "@/lib/preferences/display";
import { updateMyAvailability } from "@/lib/api/teacher-extras-client";
import { localInputToUtcIso, addMinutesUtcIso } from "@/lib/preferences/timezone";

const copy = {
  ar: { title: "محرر التفرّغ الجماعي", desc: "أضف عدة أوقات تفرّغ دفعة واحدة لجدولك.", startLbl: "بداية الموعد", durLbl: "المدة", addBtn: "إضافة للقائمة", removeBtn: "حذف", saveBtn: "حفظ المواعيد جماعياً", success: "تم حفظ أوقات التفرّغ بنجاح.", err: "فشل حفظ المواعيد.", empty: "لم تتم إضافة مواعيد للقائمة بعد.", min: "دقيقة" },
  en: { title: "Bulk availability editor", desc: "Add multiple availability slots in batch to your schedule.", startLbl: "Start Date & Time", durLbl: "Duration", addBtn: "Add to batch", removeBtn: "Remove", saveBtn: "Save bulk availability", success: "Bulk availability saved successfully.", err: "Failed to save availability.", empty: "No slots added to batch yet.", min: "min" },
} as const;

export function TeacherBulkAvailability({ locale }: { locale: Locale }) {
  const c = copy[locale];
  const [slots, setSlots] = useState<{ startLocal: string; duration: string }[]>([{ startLocal: "", duration: "45" }]);
  const [busy, setBusy] = useState(false);
  const [fb, setFb] = useState<{ tone: "ok" | "err"; message: string } | null>(null);

  function addRow() {
    setSlots((cur) => [...cur, { startLocal: "", duration: "45" }]);
  }
  function removeRow(idx: number) {
    setSlots((cur) => cur.filter((_, i) => i !== idx));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFb(null);
    try {
      const payloadSlots = slots.map((s) => {
        const startsAt = localInputToUtcIso(s.startLocal);
        const endsAt = startsAt ? addMinutesUtcIso(startsAt, Number(s.duration)) : null;
        if (!startsAt || !endsAt) throw new Error("Invalid slot time");
        return { starts_at: startsAt, ends_at: endsAt };
      });
      await updateMyAvailability({ slots: payloadSlots }, locale);
      setFb({ tone: "ok", message: c.success });
      setSlots([{ startLocal: "", duration: "45" }]);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : c.err;
      setFb({ tone: "err", message: msg });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="u-portal-card-wrap" style={{ marginTop: 16 }}>
      <h2 className="u-h2">{c.title}</h2>
      <p className="u-bs u-muted">{c.desc}</p>
      {fb && <Alert tone={fb.tone} title={fb.message} icon={fb.tone === "ok" ? "✓" : "!"} />}
      <form onSubmit={onSubmit} style={{ marginTop: 12 }}>
        {slots.map((s, idx) => (
          <div key={idx} style={{ display: "flex", gap: 12, alignItems: "flex-end", marginBottom: 12, flexWrap: "wrap" }}>
            <label className="u-field" style={{ flex: 1, minWidth: 200 }}>
              {c.startLbl}
              <input
                className="u-in"
                type="datetime-local"
                value={s.startLocal}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlots((cur) => cur.map((item, i) => (i === idx ? { ...item, startLocal: val } : item)));
                }}
                required
              />
            </label>
            <div style={{ width: 140 }}>
              <SelectField
                label={c.durLbl}
                value={s.duration}
                onChange={(e) => {
                  const val = e.target.value;
                  setSlots((cur) => cur.map((item, i) => (i === idx ? { ...item, duration: val } : item)));
                }}
              >
                <option value="30">30 {c.min}</option>
                <option value="45">45 {c.min}</option>
                <option value="60">60 {c.min}</option>
              </SelectField>
            </div>
            {slots.length > 1 && (
              <Button type="button" variant="danger" size="sm" onClick={() => removeRow(idx)}>
                {c.removeBtn}
              </Button>
            )}
          </div>
        ))}
        <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
          <Button type="button" variant="secondary" onClick={addRow}>
            + {c.addBtn}
          </Button>
          <Button type="submit" variant="primary" busy={busy}>
            {c.saveBtn}
          </Button>
        </div>
      </form>
    </Card>
  );
}
