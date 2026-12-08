import {Button} from "@/components/ui/primitives";
import {messages,type Locale,type Theme} from "@/lib/preferences/display";
import {setLocale,setTheme} from "@/app/display-actions";

export function PublicDisplaySettings({locale,theme}:{locale:Locale;theme:Theme}){
 const m=messages[locale];
 return <details className="usayd-public-settings">
  <summary>{locale==="ar"?"إعدادات العرض":"Display settings"}</summary>
  <div className="usayd-public-settings-panel">
   <form action={setLocale}><p className="u-t">{m.language}</p><div role="group" aria-label={m.language}>
    <Button type="submit" name="locale" value="ar" lang="ar" aria-pressed={locale==="ar"} variant={locale==="ar"?"primary":"secondary"}>العربية</Button>
    <Button type="submit" name="locale" value="en" lang="en" aria-pressed={locale==="en"} variant={locale==="en"?"primary":"secondary"}>English</Button>
   </div></form>
   <form action={setTheme}><p className="u-t">{m.theme}</p><div role="group" aria-label={m.theme}>
    {(["auto","light","dark"] as const).map(value=><Button key={value} type="submit" name="theme" value={value} aria-pressed={theme===value} variant={theme===value?"primary":"secondary"}>{m[value]}</Button>)}
   </div></form>
  </div>
 </details>;
}
