import type {Locale} from "../../lib/preferences/display";
import {buildBookingSlotDisplay,type BookingSlot,type BookingZones} from "./booking-slot-model";

export type BookingTimeState =
  | {kind:"ready"; zones:BookingZones; slots:readonly BookingSlot[]; initialSelection?:string}
  | {kind:"loading"|"empty"|"error"|"conflict"|"denied"|"offline"|"unavailable"};

const copy={
  ar:{
    title:"احجز حصة", stepLabel:"خطوات الحجز", steps:["النوع والمعلم","الموعد","التأكيد"],
    time:"اختر الموعد", learner:"توقيتك", teacher:"توقيت المعلم", review:"قبل التأكيد",
    selectionNote:"اختيار الموعد لا يحجز الحصة ولا يخصم من رصيدك.",
    loading:"جارٍ تحميل المواعيد", empty:"لا توجد مواعيد متاحة في هذه الفترة.",
    error:"تعذر عرض المواعيد.", conflict:"لم يعد هذا الموعد متاحًا. اختر موعدًا آخر بعد تحديث القائمة.",
    denied:"لا يمكنك عرض هذه المواعيد.", offline:"الاتصال غير متاح. لا يمكن الحجز دون اتصال.",
    unavailable:"حجز الحصص غير متاح حاليًا.",
  },
  en:{
    title:"Book a lesson", stepLabel:"Booking steps", steps:["Type & teacher","Time","Confirm"],
    time:"Choose a time", learner:"Your time", teacher:"Teacher time", review:"Before confirmation",
    selectionNote:"Choosing a time does not book a lesson or deduct a credit.",
    loading:"Loading times", empty:"No times are available in this range.",
    error:"Could not display times.", conflict:"This time is no longer available. Choose another time after refreshing the list.",
    denied:"You cannot view these times.", offline:"Connection unavailable. You cannot book offline.",
    unavailable:"Lesson booking is currently unavailable.",
  },
} as const;

/** Native selection only; an authenticated route and approved API must handle every write. */
export function BookingTimeSelection({locale,state,fieldName="slotId"}:{
  locale:Locale; state:BookingTimeState; fieldName?:string;
}){
  const c=copy[locale];
  if(state.kind!=="ready"){
    const alert=state.kind==="error"||state.kind==="conflict";
    return <div className="u-col">
      <h1 className="u-h1">{c.title}</h1>
      <section className="u-card" aria-busy={state.kind==="loading"||undefined}>
        <p className="u-bs" role={alert?"alert":"status"}>{c[state.kind]}</p>
        {state.kind==="loading"&&<div className="u-sk" aria-hidden="true"/>}
      </section>
    </div>;
  }
  let slots:ReturnType<typeof buildBookingSlotDisplay>;
  try{slots=buildBookingSlotDisplay(locale,state.zones,state.slots);}
  catch{return <BookingTimeSelection locale={locale} state={{kind:"error"}}/>;}
  if(!slots.length)return <BookingTimeSelection locale={locale} state={{kind:"empty"}}/>;
  const steps=new Intl.NumberFormat(locale);
  return <div className="u-col">
    <h1 className="u-h1">{c.title}</h1>
    <ol className="u-steps" aria-label={c.stepLabel} style={{padding:0,margin:0,listStyle:"none"}}>
      {c.steps.map((step,index)=><li key={step} aria-current={index===1?"step":undefined} className={"u-step"+(index===1?" on":"")}>
        <i aria-hidden="true">{steps.format(index+1)}</i>{step}
      </li>)}
    </ol>
    <div className="u-split">
      <section className="u-card">
        <fieldset className="u-radio-field">
          <legend>{c.time}</legend>
          <div className="u-radio-group">
            {slots.map(slot=><label className="u-card u-radio-card" key={slot.id}>
              <input type="radio" name={fieldName} value={slot.id} defaultChecked={slot.id===state.initialSelection}/>
              <span className="u-radio-copy">
                <span>{c.learner}: <bdi>{slot.learnerTime}</bdi></span>
                <span className="u-cap">{c.teacher}: <bdi>{slot.teacherTime}</bdi></span>
              </span>
            </label>)}
          </div>
        </fieldset>
      </section>
      <section className="u-card feat" style={{overflowWrap:"anywhere"}}>
        <h2 className="u-h2">{c.review}</h2>
        <dl className="u-kv">
          <dt>{c.learner}</dt><dd><bdi>{state.zones.learnerZone}</bdi></dd>
          <dt>{c.teacher}</dt><dd><bdi>{state.zones.teacherZone}</bdi></dd>
        </dl>
        <p className="u-alert info" style={{margin:0}}>{c.selectionNote}</p>
      </section>
    </div>
  </div>;
}
