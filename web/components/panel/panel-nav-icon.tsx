import {
  BarChartIcon,
  BedIcon,
  GridIcon,
  HomeIcon,
  HousesIcon,
  ImageIcon,
  InfoIcon,
  MessageIcon,
  PrinterIcon,
  ShareIcon,
  SlidersIcon,
  type IconName,
} from "@/components/ui/icons";

// The icon of one panel navigation item (lib/panel-nav.ts), by name. Every
// icon is decoration next to its label and hidden from screen readers.

const ICONS: Partial<Record<IconName, (props: { className?: string }) => React.JSX.Element>> = {
  home: HomeIcon,
  bed: BedIcon,
  "bar-chart": BarChartIcon,
  grid: GridIcon,
  printer: PrinterIcon,
  message: MessageIcon,
  info: InfoIcon,
  sliders: SlidersIcon,
  share: ShareIcon,
  image: ImageIcon,
  houses: HousesIcon,
};

export function PanelNavIcon({ name, className }: { name: IconName; className?: string }) {
  const Icon = ICONS[name] ?? GridIcon;
  return <Icon className={className} />;
}
