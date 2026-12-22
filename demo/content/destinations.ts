import type { Locale } from "./index"

type DestinationText = readonly [label: string, longLabel: string, description: string]
type Destinations = readonly [DestinationText, DestinationText, DestinationText, DestinationText, DestinationText, DestinationText]

export const destinationText: Record<Locale, Destinations> = {
  es: [
    ["Resumen", "Resumen del espacio de trabajo", "Tareas y novedades del equipo."],
    ["Proyectos", "Proyectos y líneas de trabajo", "Consulta los proyectos en curso."],
    ["Análisis", "Informes e indicadores", "Consulta los informes del equipo."],
    ["Biblioteca", "Plantillas y documentación", "Recursos que comparte el equipo."],
    ["Bandeja de entrada", "Mensajes y notificaciones", "Revisa los mensajes y avisos pendientes."],
    ["Ajustes", "Ajustes del espacio de trabajo", "Cambia las preferencias del espacio de trabajo."],
  ],
  en: [
    ["Overview", "Workspace overview", "A quick view of everything happening in the workspace."],
    ["Projects", "Projects and workstreams", "Find the work your team is doing now."],
    ["Analytics", "Reports and analytics", "See what changed and where to look next."],
    ["Library", "Templates and documentation", "Browse the materials your team shares."],
    ["Inbox", "Notifications and inbox", "Pick up the conversations that need your attention."],
    ["Settings", "Workspace preferences", "Manage how the workspace works."],
  ],
  ru: [
    ["Обзор", "Обзор рабочей области", "Задачи, обновления и последние события команды."],
    ["Проекты", "Проекты и направления работы", "Текущие проекты команды."],
    ["Аналитика", "Отчёты и показатели", "Отчёты по работе команды."],
    ["Библиотека", "Шаблоны и документация", "Документы и шаблоны, которыми поделилась команда."],
    ["Почта", "Сообщения и уведомления", "Новые сообщения и уведомления."],
    ["Настройки", "Настройки рабочей области", "Параметры рабочей области."],
  ],
  de: [
    ["Übersicht", "Übersicht des Arbeitsbereichs", "Aufgaben und aktuelle Ereignisse des Teams."],
    ["Projekte", "Projekte und Arbeitsbereiche", "Laufende Projekte des Teams."],
    ["Auswertungen", "Berichte und Kennzahlen", "Berichte zur Arbeit des Teams."],
    ["Materialsammlung", "Vorlagen und Dokumentation", "Geteilte Dokumente und Vorlagen."],
    ["Postfach", "Nachrichten und Benachrichtigungen", "Neue Nachrichten und Hinweise."],
    ["Einstellungen", "Einstellungen des Arbeitsbereichs", "Optionen für den Arbeitsbereich."],
  ],
  ar: [
    ["نظرة عامة", "نظرة عامة على مساحة العمل", "المهام وآخر مستجدات الفريق."],
    ["المشاريع", "المشاريع ومسارات العمل", "المشاريع التي يعمل عليها الفريق حاليًا."],
    ["التحليلات", "التقارير ومؤشرات الأداء", "تقارير عمل الفريق."],
    ["المكتبة", "القوالب والوثائق المشتركة", "وثائق وقوالب شاركها الفريق."],
    ["الوارد", "الرسائل الواردة والإشعارات", "رسائل وإشعارات جديدة."],
    ["الإعدادات", "إعدادات مساحة العمل", "خيارات مساحة العمل."],
  ],
  "zh-CN": [
    ["概览", "工作区概览", "查看团队任务和最新动态。"],
    ["项目", "项目和工作流程", "查看团队正在进行的项目。"],
    ["分析", "报表和数据分析", "查看团队的工作报告。"],
    ["资料库", "模板和共享文档", "浏览团队共享的文档和模板。"],
    ["收件箱", "消息和通知", "查看新消息和通知。"],
    ["设置", "工作区设置", "管理工作区选项。"],
  ],
}
