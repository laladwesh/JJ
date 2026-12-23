import type { Metadata } from "next";
import V from "@/views/EventsView";
export const metadata: Metadata = { title: "Workshops and events" };
export default function Page() { return <V />; }
