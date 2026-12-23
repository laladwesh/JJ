import type { Metadata } from "next";
import V from "@/views/CoursesView";
export const metadata: Metadata = { title: "Courses" };
export default function Page() { return <V />; }
