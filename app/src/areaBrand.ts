import { runtime } from './supabaseLayer';
import mawzafinLogo from './assets/areas/mawzafin-512.png';
import khorshidLogo from './assets/areas/khorshid-512.png';
import sakinaLogo from './assets/areas/sakina-512.png';

/**
 * لوجو المنطقة: السيرفر الأول (لو فيه رابط)، وبعده اللوجو المدمج في التطبيق،
 * ومنطقة الموظفين بترجع فاضي عشان تفضل على اللوجو القديم لحد ما يوصل لوجوها.
 */
const bundled: Record<string, string> = {
    mawzafin: mawzafinLogo,
    khorshid: khorshidLogo,
    sakina: sakinaLogo,
};

export function areaLogo(id: string): string {
    const found = runtime.areas.find((item) => item.id === id);
    if (found && found.logo) return found.logo;
    return bundled[id] ?? '';
}

/** اسم المنطقة اللي على الشاشة: من السيرفر، ولو لسه ماجاش بنرجع للافتراضي */
export function areaLabel(id: string): string {
    const found = runtime.areas.find((item) => item.id === id);
    if (found) return found.label;
    return id === 'khorshid' ? 'خورشيد' : id === 'sakina' ? 'سكينة' : 'منطقة الموظفين';
}
