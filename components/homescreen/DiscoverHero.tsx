"use client"

import { Fragment, useEffect, useRef, useState } from "react";
import {
    AnimatePresence, motion, MotionConfig,
    useMotionTemplate, useMotionValue, useSpring, useTransform,
} from "framer-motion";
import { ChevronRight, Dices, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchResultItem } from "@/utils/searchUtils";

const PERSONAS = [
    { who: "your sworn rival", line: "Back for another loss? Try to keep up this time." },
    { who: "a charming villain", line: "So. The hero finally walks into my trap." },
    { who: "a jaded detective", line: "Sit down. Start from the beginning, and leave nothing out." },
    { who: "your secret crush", line: "Oh! Hey... I was kind of hoping you'd show up." },
    { who: "your loyal knight", line: "My blade is yours. Just say where we ride." },
    { who: "literally anyone", line: "Whoever you're looking for, they're already here." },
];
const STEPS = ["Pick someone", "Say hi", "Make it your story"];

const spring = { type: "spring", mass: 1, stiffness: 160, damping: 20 } as const;
const rise = { hidden: { y: 24, opacity: 0 }, show: { y: 0, opacity: 1, transition: spring } };

interface DiscoverHeroProps {
    /** Pool for "Surprise me" and the background portrait wall */
    characters: SearchResultItem[];
    /** Up to 5 characters shown as the card deck */
    featured: SearchResultItem[];
    onPick: (char: SearchResultItem) => void;
    onSearch: () => void;
}

export default function DiscoverHero({ characters, featured, onPick, onSearch }: DiscoverHeroProps) {
    const [idx, setIdx] = useState(0);
    const persona = PERSONAS[idx];

    useEffect(() => {
        const id = setInterval(() => setIdx(i => (i + 1) % PERSONAS.length), 4200);
        return () => clearInterval(id);
    }, []);

    // pointer position: px for the spotlight, -0.5..0.5 for tilt/parallax
    const px = useMotionValue(-999), py = useMotionValue(-999);
    const nx = useSpring(0, { stiffness: 120, damping: 18 });
    const ny = useSpring(0, { stiffness: 120, damping: 18 });
    const spotlight = useMotionTemplate`radial-gradient(480px circle at ${px}px ${py}px, rgba(255,255,255,0.07), transparent 70%)`;
    const deckRotateY = useTransform(nx, v => v * 22);
    const deckRotateX = useTransform(ny, v => v * -16);
    const wallX = useTransform(nx, v => v * -40);
    const wallY = useTransform(ny, v => v * -24);

    // Surprise me: the deck does a wave while the centre card slot-machines, then opens the pick
    const [rolling, setRolling] = useState(false);
    const [rolls, setRolls] = useState(0);
    const [landed, setLanded] = useState<SearchResultItem | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const surprise = () => {
        if (rolling || characters.length < 1) return;
        setRolling(true);
        setRolls(r => r + 1);
        let ticks = 0;
        timer.current = setInterval(() => {
            const char = characters[Math.floor(Math.random() * characters.length)];
            setLanded(char);
            if (++ticks < 10) return;
            clearInterval(timer.current);
            setRolling(false);
            timer.current = setTimeout(() => onPick(char), 700);
        }, 110);
    };

    const deck = featured.slice(0, 5);
    if (landed && deck.length) deck[Math.floor(deck.length / 2)] = landed;
    const mid = (deck.length - 1) / 2;

    const third = Math.ceil(characters.length / 3);
    const wallRows = [0, 1, 2].map(r => characters.slice(r * third, (r + 1) * third));

    return (
        // reducedMotion="user" drops the transform animations for people who ask for less motion
        <MotionConfig reducedMotion="user">
            <motion.div
                initial="hidden"
                animate="show"
                variants={{ hidden: { opacity: 0, scale: 0.97 }, show: { opacity: 1, scale: 1, transition: { ...spring, staggerChildren: 0.08, delayChildren: 0.1 } } }}
                onMouseMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    px.set(e.clientX - r.left); py.set(e.clientY - r.top);
                    nx.set((e.clientX - r.left) / r.width - 0.5); ny.set((e.clientY - r.top) / r.height - 0.5);
                }}
                onMouseLeave={() => { px.set(-999); py.set(-999); nx.set(0); ny.set(0); }}
                className=" rounded-3xl! relative mx-6 p-6 sm:p-10 md:min-h-[28rem] flex flex-col md:flex-row md:items-center md:justify-between gap-8"
            >
                {/* static wrapper so the bottom fade stays level while the wall rotates/parallaxes; fully transparent by the hero's bottom edge */}
                <div
                    aria-hidden
                    className="absolute -inset-x-16 -top-64 -bottom-16 pointer-events-none"
                    style={{ maskImage: "linear-gradient(to bottom, black calc(100% - 20rem), transparent calc(100% - 4rem))" }}
                >
                {/* portrait wall: three rows drifting in opposite directions, faded out behind the text */}
                <motion.div
                    style={{ x: wallX, y: wallY, maskImage: "linear-gradient(to right, transparent 15%, black 75%)" }}
                    className="absolute inset-x-0 top-48 bottom-0 flex flex-col justify-center gap-3 -rotate-6 opacity-25"
                >
                    {wallRows.map((row, r) => (
                        <motion.div
                            key={r}
                            className="flex gap-3 w-max"
                            animate={{ x: r % 2 ? ["-50%", "0%"] : ["0%", "-50%"] }}
                            transition={{ duration: 70 + r * 15, repeat: Infinity, ease: "linear" }}
                        >
                            {/* doubled so the -50% loop is seamless */}
                            {[...row, ...row].map((char, i) => (
                                <img key={i} src={char.image} alt="" className="w-28 h-40 rounded-xl object-cover object-[50%_30%] shrink-0" />
                            ))}
                        </motion.div>
                    ))}
                </motion.div>
                </div>

                {/* aurora, same palette as palmirror-exc */}
                <motion.div
                    aria-hidden
                    className="absolute -top-32 -left-24 w-[32rem] h-80 rounded-full blur-3xl opacity-20 pointer-events-none"
                    style={{ background: "linear-gradient(120deg, #ff8ca1, #8cc1e6, #9e8ce6)" }}
                    animate={{ x: [0, 90, 0], y: [0, 40, 0], scale: [1, 1.15, 1] }}
                    transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.div
                    aria-hidden
                    className="absolute -bottom-40 right-0 w-[28rem] h-72 rounded-full blur-3xl opacity-15 pointer-events-none"
                    style={{ background: "linear-gradient(120deg, #9e8ce6, #ffb3c6, #b3e0f5)" }}
                    animate={{ x: [0, -70, 0], y: [0, -30, 0], scale: [1.1, 1, 1.1] }}
                    transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
                />
                {/* <motion.div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: spotlight }} /> */}

                <div className="relative z-10 flex flex-col items-start gap-5 min-w-0">
                    {/* <motion.div variants={rise} className="relative flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs overflow-hidden">
                        <Sparkles className="size-3.5" /> New here? Start here
                        <motion.span
                            aria-hidden
                            className="absolute inset-y-0 w-10 -skew-x-12 bg-white/20 blur-sm"
                            animate={{ left: ["-30%", "130%"] }}
                            transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 3, ease: "easeInOut" }}
                        />
                    </motion.div> */}

                    <motion.h1 variants={rise} className="text-4xl sm:text-5xl xl:text-7xl font-extrabold tracking-tight leading-[1.05] text-center md:text-start">
                        Pal with
                        {/* invisible copies of every persona size the box to the longest one at any width, so rotating never shifts the layout */}
                        <span className="grid pb-[0.2em] overflow-hidden" aria-label={persona.who}>
                            {PERSONAS.map(p => (
                                <span key={p.who} aria-hidden className="invisible [grid-area:1/1]">{p.who}</span>
                            ))}
                            <span className="[grid-area:1/1]">
                            <AnimatePresence mode="wait" initial={false}>
                                <motion.span
                                    key={idx}
                                    aria-hidden
                                    className="inline-block"
                                    initial="hidden" animate="show" exit="exit"
                                    variants={{ show: { transition: { staggerChildren: 0.01 } }, exit: { transition: { staggerChildren: 0.01 } } }}
                                >
                                    {persona.who.split(" ").map((word, w) => (
                                        // words stay whole; the plain space between them is where it may wrap
                                        <Fragment key={w}>
                                        {w > 0 && " "}
                                        <span className="inline-block whitespace-nowrap">
                                            {[...word].map((ch, i) => (
                                                <motion.span
                                                    key={i}
                                                    className="inline-block palmirror-exc-text"
                                                    variants={{
                                                        hidden: { y: "90%", opacity: 0, rotate: 14, filter: "blur(6px)" },
                                                        show: { y: 0, opacity: 1, rotate: 0, filter: "blur(0px)", transition: { type: "spring", stiffness: 260, damping: 18 } },
                                                        exit: { y: "-90%", opacity: 0, filter: "blur(6px)", transition: { duration: 0.18 } },
                                                    }}
                                                >
                                                    {ch}
                                                </motion.span>
                                            ))}
                                        </span>
                                        </Fragment>
                                    ))}
                                </motion.span>
                            </AnimatePresence>
                            </span>
                        </span>
                    </motion.h1>

                    {/* what a chat feels like: the persona's opening line, typed out */}
                    <motion.div variants={rise} className="min-h-[4.25rem] w-full max-w-sm px-4 py-3 rounded-2xl rounded-bl-sm bg-white/5 border border-white/10 backdrop-blur-md text-sm">
                        <motion.p
                            key={idx}
                            aria-label={persona.line}
                            initial="hidden" animate="show"
                            variants={{ show: { transition: { staggerChildren: 0.022, delayChildren: 0.35 } } }}
                        >
                            {[...persona.line].map((ch, i) => (
                                <motion.span key={i} aria-hidden variants={{ hidden: { opacity: 0 }, show: { opacity: 0.8 } }}>{ch}</motion.span>
                            ))}
                        </motion.p>
                    </motion.div>

                    <motion.div variants={rise} className="flex-wrap gap-2 max-sm:w-full hidden md:flex">
                        <Button
                            size="lg"
                            disabled={characters.length < 1}
                            onClick={surprise}
                            className="max-sm:w-full font-bold shadow-[0_0_40px_-6px_rgba(255,179,198,0.6)]"
                        >
                            <motion.span className="inline-flex" animate={{ rotate: rolls * 360 }} transition={{ duration: 1.1, ease: "easeOut" }}>
                                <Dices />
                            </motion.span>
                            {rolling ? "Rolling..." : "Surprise me"}
                        </Button>
                        <Button size="lg" variant="outline" className="max-sm:w-full backdrop-blur-md" onClick={onSearch}>
                            <Search /> Search characters
                        </Button>
                    </motion.div>

                    <motion.ol variants={rise} className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[9px] sm:text-xs opacity-50">
                        {STEPS.map((step, i) => (
                            <li key={step} className="flex items-center gap-1.5">
                                {i > 0 && <ChevronRight className="size-3" />}
                                <span className="grid place-items-center size-4 rounded-full bg-white/10 text-[10px] font-bold">{i + 1}</span>
                                {step}
                            </li>
                        ))}
                    </motion.ol>
                </div>

                {/* the deck: tilts toward the pointer, each card bobs on its own, offset slightly down to be behind buttons on mobile */}
                <div className="relative z-10 shrink-0 self-center md:pr-4 -mb-18 mt-8 md:mt-0 md:mb-0" style={{ perspective: 900 }}>
                    <motion.div className="flex items-center" style={{ rotateX: deckRotateX, rotateY: deckRotateY, transformStyle: "preserve-3d" }}>
                        {deck.map((char, i) => {
                            const off = i - mid;
                            const isMid = off === 0;
                            const y = Math.abs(off) * 14 - (isMid ? 6 : 0);
                            return (
                                <motion.button
                                    key={i}
                                    aria-label={char.name}
                                    onClick={() => onPick(char)}
                                    initial={{ y: 80, opacity: 0, rotate: 0, scale: 0.8 }}
                                    animate={{
                                        y: rolling ? [y, y - 30, y] : y,
                                        opacity: 1,
                                        rotate: off * 9,
                                        scale: isMid ? 1.1 : 1,
                                        zIndex: isMid ? 2 : 1,
                                    }}
                                    whileHover={{ y: y - 18, scale: 1.14, rotate: off * 4, zIndex: 3 }}
                                    transition={rolling
                                        ? { ...spring, y: { duration: 0.45, repeat: Infinity, delay: i * 0.07 } }
                                        : { ...spring, delay: landed ? 0 : 0.3 + i * 0.09 }}
                                    // outer two cards only fit on wide screens
                                    className={`group relative w-32 h-48 -ml-10 md:-ml-14 first:ml-0 rounded-2xl cursor-pointer ${Math.abs(off) > 1 ? "hidden xl:block" : ""} ${deck.length > 3 && i === 1 ? "max-xl:ml-0!" : ""}`}
                                >
                                    <motion.div
                                        className={`w-full h-full rounded-2xl overflow-hidden border bg-neutral-900 transition-[border-color,box-shadow] duration-500 ${isMid && landed && !rolling ? "border-pink-200/70 shadow-[0_0_50px_-4px_rgba(255,179,198,0.7)]" : "border-white/15 shadow-2xl"}`}
                                        animate={{ y: [0, -7, 0] }}
                                        transition={{ duration: 4 + i * 0.6, repeat: Infinity, ease: "easeInOut", delay: i * 0.5 }}
                                    >
                                        <AnimatePresence initial={false}>
                                            <motion.img
                                                key={char.id}
                                                src={char.image}
                                                alt=""
                                                initial={{ y: "-100%" }}
                                                animate={{ y: 0 }}
                                                exit={{ y: "100%" }}
                                                transition={{ duration: 0.1, ease: "linear" }}
                                                className="absolute inset-0 w-full h-full object-cover object-[50%_30%]"
                                            />
                                        </AnimatePresence>
                                        <span className={`absolute inset-x-0 bottom-0 p-2 pt-6 bg-linear-to-t from-black/90 to-transparent text-[11px] font-bold text-start truncate transition-opacity group-hover:opacity-100 ${isMid ? "opacity-100" : "opacity-0"}`}>
                                            {char.name}
                                        </span>
                                    </motion.div>
                                </motion.button>
                            );
                        })}
                    </motion.div>
                </div>
                
                {/* mobile buttons */}
                <motion.div variants={rise} className="flex z-20 flex-wrap gap-2 max-sm:w-full md:hidden">
                        <Button
                            size="lg"
                            disabled={characters.length < 1}
                            onClick={surprise}
                            className="max-sm:w-full font-bold shadow-[0_0_40px_-6px_rgba(255,179,198,0.6)]"
                        >
                            <motion.span className="inline-flex" animate={{ rotate: rolls * 360 }} transition={{ duration: 1.1, ease: "easeOut" }}>
                                <Dices />
                            </motion.span>
                            {rolling ? "Rolling..." : "Surprise me"}
                        </Button>
                        <Button size="lg" variant="outline" className="max-sm:w-full backdrop-blur-md" onClick={onSearch}>
                            <Search /> Search characters
                        </Button>
                    </motion.div>
            </motion.div>
        </MotionConfig>
    );
}
