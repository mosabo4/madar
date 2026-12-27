var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "note",
  "title": "معلومة",
  "description": "معرفة أو طريقة عمل أو خبرة تصلح لأكثر من مرة.",
  "type": "object",
  "properties": {
    "text": {
      "type": "string",
      "title": "المعلومة",
      "format": "long",
      "x-body": true
    },
    "kind": {
      "type": "string",
      "title": "النوع",
      "enum": ["fact", "method", "principle", "goal", "experience"],
      "x-names": {
        "fact": "معلومة",
        "method": "طريقة عمل",
        "principle": "مبدأ",
        "goal": "هدف",
        "experience": "خبرة"
      },
      "default": "fact"
    },
    "status": {
      "type": "string",
      "title": "الحالة",
      "enum": ["current", "old"],
      "x-names": {
        "current": "صالحة",
        "old": "قديمة"
      },
      "x-tones": {
        "old": "off"
      },
      "default": "current"
    }
  },
  "x-plural": "المعارف",
  "x-ask": ["title", "text", "kind", "domain"],
  "x-folder": "notes",
  "x-place": "any"
}
`;export{e as default};