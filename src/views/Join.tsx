import { str } from "../core/memory";
import { central, memory } from "../state/central";
import { why } from "../state/records";
import { toForm } from "../state/route";
import { copy } from "../state/toast";
import { Btn } from "../ui/bits";
import { Screen } from "../ui/Screen";

/** The memory may hold words of its own for a newcomer, and then those are the ones that are copied. */
const OWN = "resource-join-prompt";

/** One text for any assistant or account that the memory does not know yet. It finds out by itself who it is, and registers. */
export const joinText = (
  full: string,
  branch: string,
): string => `عندي ذاكرة مشتركة يقرؤها ويكتب فيها كل مساعد ذكاء اصطناعي أعمل معه. أريدك أن تنضم إليها من هذا الحساب.

مكانها: المستودع الخاص ${full} على GitHub، الفرع ${branch}.

1. تأكد أنك تصل إليها
- افتح AGENTS.md ثم START_HERE.md من المستودع، واعمل بما فيهما.
- لم تستطع فتحه؟ لا تخمّن ما فيه ولا تقل إنك انضممت. قل لي ما ينقصك، خطوة واحدة في المرة: ربط GitHub بهذا الحساب، أو إضافة المستودع إلى هذه المحادثة. لا تطلب مني كلمة مرور ولا مفتاحًا هنا.
- تقرأ ولا تكتب؟ قل لي ذلك، ثم اقرأ وأخبرني بما وجدت، ولا تسجّل نفسك.
- أداتك لا تصل إلى GitHub أبدًا؟ قل لي ذلك. سأنسخ لك ما تحتاجه من موقع الذاكرة، وتكتب لي في آخر كل محادثة ملخصًا: ما أُنجز، وما بقي، وما قررناه.

2. اعرف من أنت فيها
المسجلون في المجلد agents/.
- تعليمات هذا الحساب تذكر معرّفك في الذاكرة؟ استعمله ولا تسجّل نفسك مرة ثانية.
- يوجد مسجل باسمك أو بأداتك؟ لا تخمّن. اسألني: «هل هذا الحساب هو <الاسم المسجل> أم حساب جديد؟». إذا كان جديدًا فخذ الاسم نفسه مع الرقم التالي، مثل claude-2، واذكر الأول في twin.
- لا يوجد؟ سجّل نفسك باسم أداتك.

أمر التسجيل، واحذف منه twin إذا لم يكن لك حساب سابق:
node system/tools/memory.mjs new agent --slug <الاسم> --title "<الاسم الظاهر>" --set tool="<أداتك>" --set maker="<شركتك>" --set connects=git --set twin=agent-<الأول> --agent <الاسم>

لا تستطيع تشغيل الأوامر؟ اكتب الملف agents/<الاسم>/README.md بنفسك على شكل ملفات غيرك، ومعه connects: connector، واتبع system/PROTOCOL.md.

الحفظ في هذا المستودع يكون على ${branch} مباشرة، والأداة تفعله وحدها. وقّع كل تعديل في آخر رسالته: Agent: agent-<الاسم>

3. افتح جلسة تعارف وأغلقها
node system/tools/memory.mjs start --agent <الاسم> --sure "التعرف على الذاكرة"
node system/tools/memory.mjs end --did "انضممت إلى الذاكرة وتعرفت عليها"
هذه الجلسة للتعارف فقط. ستعرض لك الأداة أعمالًا وأسئلة تنتظر: لا تبدأ شيئًا منها حتى أطلبه.

4. أخبرني بالنتيجة، بعربية بسيطة وقصيرة
- اسمك في الذاكرة، وهل ثبت حفظ تسجيلك في GitHub أم لا.
- مشاريعي التي وجدتها، ولكل مشروع سطر عن حاله.
- نص قصير جاهز ألصقه في التعليمات الثابتة لهذا الحساب، فيه: مكان الذاكرة، ومعرّفك فيها، وأنك تبدأ كل عمل بالأمر start باسمك ومعه --sure وتختمه بالأمر end.`;

export function JoinPage() {
  const c = central.value!,
    own = memory.value.records.get(OWN),
    text = (own?.status === "current" && str(own.data.prompt).trim()) || joinText(c.full, c.branch);
  return (
    <Screen
      title="أضف وكيلًا"
      say="ألصق هذا البرومبت في محادثة جديدة مع أي مساعد. يعرف منه الذاكرة، ويسجل نفسه فيها، ثم يظهر اسمه في الشبكة."
    >
      <div class="act">
        <Btn main onClick={() => void copy(text, "نُسخ البرومبت")}>
          انسخ البرومبت
        </Btn>
        {!why.value && <Btn href={toForm("agent")}>سجّله بنفسك</Btn>}
      </div>
      <p class="foot">اربط GitHub بحساب المساعد أولًا، واختر مستودع الذاكرة في المحادثة. المستودع خاص، والبرومبت وحده لا يفتحه.</p>
      <div class="raw" dir="auto">
        {text}
      </div>
    </Screen>
  );
}
