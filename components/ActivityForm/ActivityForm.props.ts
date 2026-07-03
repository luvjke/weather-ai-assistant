import type { Activity } from "@/lib/types";

export interface ActivityFormProps {
  activities: Activity[];
  onChange: (activities: Activity[]) => void;
  disabled?: boolean;
}
