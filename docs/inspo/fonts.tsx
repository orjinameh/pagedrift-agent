// Put in app/layout.tsx (Next.js App Router). Sets CSS vars used by globals.css.
import {Bricolage_Grotesque, DM_Sans, JetBrains_Mono} from 'next/font/google';

export const display = Bricolage_Grotesque({subsets:['latin'], weight:['500','600','700','800'], variable:'--font-display', display:'swap'});
export const body    = DM_Sans({subsets:['latin'], weight:['400','500','600','700'], variable:'--font-body', display:'swap'});
export const mono    = JetBrains_Mono({subsets:['latin'], weight:['400','500','600','700'], variable:'--font-mono', display:'swap'});
// <html className={`${display.variable} ${body.variable} ${mono.variable}`}>
