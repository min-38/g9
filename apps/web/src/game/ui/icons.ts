import {
  Book,
  BookOpen,
  Box,
  Briefcase,
  CirclePlus,
  Code,
  Hand,
  Handshake,
  Headphones,
  Moon,
  Music,
  Music2,
  Palette,
  PartyPopper,
  PenLine,
  Smile,
  ThumbsUp,
  type LucideIcon,
} from "lucide-react";
import type { Activity } from "@g9/shared";
import type { WheelAction } from "./store";

// lucide에 V·박수 손 모양이 없어 가까운 것으로 대신함
export const WHEEL_ICON: Record<WheelAction, LucideIcon> = {
  wave: Hand,
  v_sign: Smile,
  high_five: Handshake,
  dance_01: Music,
  dance_02: Music2,
  thumbs_up: ThumbsUp,
  clap: PartyPopper,
  status: CirclePlus,
  interact: Box,
};
export const ACTIVITY_ICON: Record<Activity, LucideIcon> = {
  study: BookOpen,
  coding: Code,
  reading: Book,
  work: Briefcase,
  writing: PenLine,
  drawing: Palette,
  music: Headphones,
  rest: Moon,
};
/** 아이콘 크기 (px) */
export const ICON = 15;
