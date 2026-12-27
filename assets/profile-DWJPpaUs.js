var e=`{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "profile",
  "title": "ملف شخصي",
  "description": "من هو صاحب الذاكرة وكيف يحب أن يعمل معه المساعدون.",
  "type": "object",
  "properties": {
    "about": {
      "type": "string",
      "title": "نبذة",
      "format": "long"
    },
    "roles": {
      "type": "array",
      "title": "العمل والدراسة",
      "items": {
        "type": "string"
      }
    },
    "languages": {
      "type": "array",
      "title": "اللغات",
      "items": {
        "type": "string"
      }
    },
    "tools": {
      "type": "array",
      "title": "الأدوات",
      "items": {
        "type": "string"
      }
    }
  },
  "x-plural": "الملف الشخصي",
  "x-ask": ["title", "about", "roles", "languages", "tools"],
  "x-folder": "profile",
  "x-file": "README.md",
  "x-place": "root"
}
`;export{e as default};