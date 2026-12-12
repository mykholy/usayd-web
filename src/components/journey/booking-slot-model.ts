import type {Locale} from "../../lib/preferences/display";

export type BookingSlot = Readonly<{id:string; startsAtUtc:string; endsAtUtc:string}>;
export type BookingZones = Readonly<{learnerZone:string; teacherZone:string}>;

function utcInstant(value:string) {
  const pattern=/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,3}))?Z$/;
  const parts=pattern.exec(value);
  const instant=new Date(value);
  if(!parts || !Number.isFinite(instant.getTime()) ||
     instant.toISOString()!==parts[1]+"."+(parts[2]??"").padEnd(3,"0")+"Z"){
    throw new RangeError("Invalid UTC slot instant");
  }
  return instant;
}

function clock(locale:Locale,timeZone:string) {
  // An IANA identifier (including UTC) keeps DST information; a numeric offset does not.
  if(!/^[A-Za-z_][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/.test(timeZone)){
    throw new RangeError("Invalid slot timezone");
  }
  return new Intl.DateTimeFormat(locale,{
    timeZone, year:"numeric", month:"short", day:"numeric",
    hour:"numeric", minute:"2-digit", timeZoneName:"shortOffset",
  });
}

/** Derive display values only. Backend availability and booking authorization remain authoritative. */
export function buildBookingSlotDisplay(locale:Locale,zones:BookingZones,slots:readonly BookingSlot[]){
  const learner=clock(locale,zones.learnerZone);
  const teacher=clock(locale,zones.teacherZone);
  const ids=new Set<string>();
  return slots.map(slot=>{
    const start=utcInstant(slot.startsAtUtc);
    const end=utcInstant(slot.endsAtUtc);
    if(!slot.id.trim() || ids.has(slot.id) || end<=start) throw new RangeError("Invalid slot");
    ids.add(slot.id);
    return {slot,start,end};
  }).sort((a,b)=>a.start.getTime()-b.start.getTime()).map(({slot,start,end})=>({
    id:slot.id,
    startsAtUtc:slot.startsAtUtc,
    learnerTime:learner.format(start)+" – "+learner.format(end),
    teacherTime:teacher.format(start)+" – "+teacher.format(end),
  }));
}
