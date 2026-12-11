import { ImageResponse } from "next/og";
import { SaathiMark } from "./app-icon/mark";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The icon an iPhone uses when Saathi is added to the home screen. */
export default function AppleIcon() {
  return new ImageResponse(<SaathiMark size={180} />, size);
}
