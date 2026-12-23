import type { Metadata } from "next";
import V from "@/views/NewsView";
export const metadata: Metadata = { title: "News" };
export default function Page() { return <V />; }
