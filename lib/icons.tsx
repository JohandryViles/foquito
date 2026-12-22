import type { ReactNode } from 'react';

// Trazos en una cuadrícula de 24. El tamaño, el grosor y el color los pone ui.css.
const icon = (shapes: ReactNode) => () => <svg viewBox="0 0 24 24" aria-hidden="true">{shapes}</svg>;

export const RefreshIcon = icon(<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3l2.2 2.2M19.5 4.4v4.5H15" />);
export const GearIcon = icon(
  <>
    <path d="M9.9 5.4L10 2.8A9.4 9.4 0 0 1 14 2.8L14.1 5.4A6.9 6.9 0 0 1 16.6 6.9L19 5.7A9.4 9.4 0 0 1 20.9 9.1L18.7 10.6A6.9 6.9 0 0 1 18.7 13.4L20.9 14.9A9.4 9.4 0 0 1 19 18.3L16.6 17.1A6.9 6.9 0 0 1 14.1 18.6L14 21.2A9.4 9.4 0 0 1 10 21.2L9.9 18.6A6.9 6.9 0 0 1 7.4 17.1L5 18.3A9.4 9.4 0 0 1 3.1 14.9L5.3 13.4A6.9 6.9 0 0 1 5.3 10.6L3.1 9.1A9.4 9.4 0 0 1 5 5.7L7.4 6.9A6.9 6.9 0 0 1 9.9 5.4Z" />
    <circle cx="12" cy="12" r="2.9" />
  </>,
);
export const CalendarIcon = icon(
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4M12 12.7v5M9.5 15.2h5" />
  </>,
);
export const CheckIcon = icon(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const BackIcon = icon(<path d="M14.5 5.5L8 12l6.5 6.5" />);
export const ChevronIcon = icon(<path d="M9.5 6l6 6-6 6" />);
export const TabIcon = icon(<path d="M13.5 4.5h6v6M19.5 4.5l-8 8M10 5.5H7A2.5 2.5 0 0 0 4.5 8v9A2.5 2.5 0 0 0 7 19.5h9a2.5 2.5 0 0 0 2.5-2.5v-3" />);
export const FileIcon = icon(<path d="M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10zM13.5 3.5v5h5" />);
export const DownloadIcon = icon(<path d="M12 4v10.5M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />);
export const CoffeeIcon = icon(<path d="M5 9h11.5v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16.5 10.5h1a2.5 2.5 0 0 1 0 5h-1M8.8 3.5v2.3M12.7 3.5v2.3" />);
export const BreadIcon = icon(<path d="M5 11.2A3.4 3.4 0 0 1 6.5 4.8h11A3.4 3.4 0 0 1 19 11.2v6.3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />);

const PageIcon = icon(<path d="M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10zM13.5 3.5v5h5M9 12.8h6M9 16.3h4" />);
const FolderIcon = icon(<path d="M3.5 7.5a2 2 0 0 1 2-2h4L12 8h6.5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />);
const LinkIcon = icon(<path d="M10 13.5a4 4 0 0 0 5.9.3l2.4-2.4a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10.5a4 4 0 0 0-5.9-.3l-2.4 2.4a4 4 0 0 0 5.7 5.7l1.2-1.2" />);
const PencilIcon = icon(<path d="M4.5 19.5l1-4.2L16 4.8a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5zM14 6.8l3.2 3.2" />);
const QuestionIcon = icon(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.7 9.7a2.4 2.4 0 1 1 3.4 2.2c-.7.3-1.1.8-1.1 1.6M12 16.4v.1" />
  </>,
);
const SpeechIcon = icon(<path d="M4 7a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7v7a2.5 2.5 0 0 1-2.5 2.5H11L6.5 20v-3.5A2.5 2.5 0 0 1 4 14z" />);
const ActivityIcon = icon(<path d="M7.5 4.5h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3zM9 12h6M12 9v6" />);

const MODULES: Record<string, typeof FileIcon> = {
  assign: PencilIcon, quiz: QuestionIcon, choice: QuestionIcon, feedback: QuestionIcon, forum: SpeechIcon, chat: SpeechIcon,
  resource: FileIcon, page: PageIcon, book: PageIcon, folder: FolderIcon, url: LinkIcon,
};
export const moduleIcon = (module: string) => MODULES[module] ?? ActivityIcon;
