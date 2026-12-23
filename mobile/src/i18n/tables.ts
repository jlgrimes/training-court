// Translation tables: the website's gt-react tables (public/_gt/<locale>.json) plus mobile-only
// strings (./mobile/<locale>.json, ids prefixed "mobile."). English lives inline at each t() call.
import de from '../../../public/_gt/de.json';
import es from '../../../public/_gt/es.json';
import fr from '../../../public/_gt/fr.json';
import id from '../../../public/_gt/id.json';
import it from '../../../public/_gt/it.json';
import ja from '../../../public/_gt/ja.json';
import ko from '../../../public/_gt/ko.json';
import pt from '../../../public/_gt/pt.json';
import th from '../../../public/_gt/th.json';
import zhHans from '../../../public/_gt/zh-Hans.json';
import mDe from './mobile/de.json';
import mEs from './mobile/es.json';
import mFr from './mobile/fr.json';
import mId from './mobile/id.json';
import mIt from './mobile/it.json';
import mJa from './mobile/ja.json';
import mKo from './mobile/ko.json';
import mPt from './mobile/pt.json';
import mTh from './mobile/th.json';
import mZhHans from './mobile/zh-Hans.json';

export type Table = Record<string, string>;

// Website strings with links or bold text are stored as arrays. The app only shows plain text, so skip those.
const merge = (web: Record<string, unknown>, mobile: Table): Table => ({
  ...Object.fromEntries(Object.entries(web).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
  ...mobile,
});

export const TRANSLATIONS: Record<string, Table> = {
  de: merge(de, mDe),
  es: merge(es, mEs),
  fr: merge(fr, mFr),
  id: merge(id, mId),
  it: merge(it, mIt),
  ja: merge(ja, mJa),
  ko: merge(ko, mKo),
  pt: merge(pt, mPt),
  th: merge(th, mTh),
  'zh-Hans': merge(zhHans, mZhHans),
};
