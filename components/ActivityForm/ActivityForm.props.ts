import type { Activity } from "@/types";

export interface ActivityFormProps {
  activities: Activity[];
  onChange: (activities: Activity[]) => void;
  disabled?: boolean;
}
