var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "lesson",
  "title": "درس",
  "description": "ما تعلمناه من عمل سابق حتى لا يتكرر الخطأ.",
  "type": "object",
  "properties": {
    "text": {
      "type": "string",
      "title": "الدرس",
      "description": "ما الذي يُفعل في المرة القادمة.",
      "format": "long",
      "x-body": true
    },
    "happened": {
      "type": "string",
      "title": "ما حدث",
      "description": "الواقعة التي جاء منها الدرس.",
      "format": "long"
    },
    "avoid": {
      "type": "string",
      "title": "تجنّب",
      "format": "long"
    },
    "outputs": {
      "type": "array",
      "title": "نوع الناتج",
      "items": {
        "type": "string",
        "enum": ["app", "website", "report", "slides", "map", "chart", "code", "text", "data"],
        "x-names": {
          "app": "تطبيق",
          "website": "موقع",
          "report": "تقرير",
          "slides": "عرض",
          "map": "خريطة",
          "chart": "رسم بياني",
          "code": "كود",
          "text": "نص",
          "data": "بيانات"
        }
      }
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["current", "old"],
      "x-names": {
        "current": "يُعمل به",
        "old": "قديم"
      },
      "x-tones": {
        "old": "off"
      },
      "default": "current"
    }
  },
  "x-plural": "الدروس المستفادة",
  "x-ask": ["title", "text", "happened", "avoid"],
  "x-folder": "lessons",
  "x-place": "any"
}
`;export{e as default};