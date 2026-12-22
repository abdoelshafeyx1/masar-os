// قوالب المشاريع: جاهزة + قوالب المستخدم المحفوظة (داخل prefs.templates)
import { state, savePrefs, uid } from './state.js';

export const BUILTIN = [
  { id: 'b-site', builtin: true, emoji: '🚀', color: 'teal', name: 'إطلاق موقع', doneMeans: 'الموقع منشور ويعمل على الموبايل والكمبيوتر',
    steps: ['جمع المحتوى والصور من العميل', 'تصميم الصفحة الرئيسية', 'تصميم باقي الصفحات', 'تنفيذ الصفحات', 'ربط النماذج والتواصل', 'اختبار الموبايل والمتصفحات', 'ربط الدومين والنشر', 'تسليم وشرح للعميل'] },
  { id: 'b-brand', builtin: true, emoji: '🎨', color: 'rose', name: 'هوية بصرية', doneMeans: 'ملفات الشعار والدليل المختصر مُسلَّمة',
    steps: ['جلسة تعريف واستيعاب الاحتياج', 'بحث ومراجع بصرية', 'مسودات الشعار (٣ اتجاهات)', 'اختيار اتجاه وتطويره', 'الألوان والخطوط', 'تطبيقات الهوية (كارت، سوشيال)', 'تصدير الملفات النهائية', 'تسليم دليل الاستخدام'] },
  { id: 'b-client', builtin: true, emoji: '🧾', color: 'amber', name: 'تسليم مشروع عميل', doneMeans: 'العميل استلم واعتمد وسدّد',
    steps: ['مراجعة نهائية للجودة', 'تجهيز ملفات التسليم', 'إرسال التسليم للعميل', 'جمع الملاحظات', 'تنفيذ التعديلات المتفق عليها', 'إصدار الفاتورة النهائية', 'تحصيل الدفعة', 'طلب رأي أو توصية'] },
  { id: 'b-learn', builtin: true, emoji: '📚', color: 'violet', name: 'تعلّم مهارة جديدة', doneMeans: 'أبني مشروعاً صغيراً بالمهارة لوحدي',
    steps: ['تحديد هدف التعلّم والمصدر', 'الأساسيات (٣ دروس)', 'تمرين تطبيقي على الأساسيات', 'المستوى المتوسط', 'مشروع صغير كامل', 'مراجعة الأخطاء وتدوين الملاحظات'] },
  { id: 'b-launch', builtin: true, emoji: '📣', color: 'blue', name: 'إطلاق منتج', doneMeans: 'أول ١٠ عملاء حقيقيين',
    steps: ['تحديد العرض والسعر', 'صفحة الهبوط', 'محتوى الإطلاق (٥ منشورات)', 'قائمة أول ٥٠ شخص للتواصل', 'يوم الإطلاق', 'متابعة وتحسين بعد أسبوع'] },
];

export const allTemplates = () => [...BUILTIN, ...(state.prefs.templates || [])];

export async function saveProjectAsTemplate(p) {
  const tpl = { id: uid(), name: p.name, emoji: p.emoji || '📁', color: p.color || 'teal', doneMeans: p.doneMeans || '', steps: (p.steps || []).map((s) => s.text) };
  await savePrefs({ templates: [...(state.prefs.templates || []), tpl] }, { silent: true });
  return tpl;
}
export async function deleteTemplate(id) {
  const tpl = (state.prefs.templates || []).find((t) => t.id === id);
  await savePrefs({ templates: (state.prefs.templates || []).filter((t) => t.id !== id) });
  return tpl;
}
export const stepsFromTemplate = (tpl) => tpl.steps.map((text) => ({ id: uid(), text, done: false }));
