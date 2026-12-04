import { Card, Button } from "@/components/ui/primitives";
import {messages} from "@/lib/preferences/display";
import {readDisplayPreferences} from "@/lib/preferences/server";
import {setLocale,setTheme} from "./display-actions";
// Server Component: registration remains closed until launch gates are approved.
export default async function Home() {
  const {locale,theme}=await readDisplayPreferences();
  const text=messages[locale];
  return <main className="availability"><Card><h1 className="u-h1">{text.title}</h1><p className="u-b">{text.closed}</p><form action={setLocale} className="u-col"><p className="u-t" id="language-label">{text.language}</p><div className="u-row preference-options" role="group" aria-labelledby="language-label"><Button type="submit" name="locale" value="ar" lang="ar" aria-pressed={locale==="ar"} variant={locale==="ar"?"primary":"secondary"}>العربية</Button><Button type="submit" name="locale" value="en" lang="en" aria-pressed={locale==="en"} variant={locale==="en"?"primary":"secondary"}>English</Button></div></form><form action={setTheme} className="u-col"><p className="u-t" id="theme-label">{text.theme}</p><div className="u-row preference-options" role="group" aria-labelledby="theme-label">{(["auto","light","dark"] as const).map(value=><Button key={value} type="submit" name="theme" value={value} aria-pressed={theme===value} variant={theme===value?"primary":"secondary"}>{text[value]}</Button>)}</div></form></Card></main>;
}
