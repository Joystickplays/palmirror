"use client"

import { useState, useEffect, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"

import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { useRouter } from 'next/navigation';
import { CirclePlus, Trash2, BadgeInfo, Check, X } from 'lucide-react';

import { AnimatePresence, motion } from "motion/react"
import NumberFlow from '@number-flow/react'

import pako from 'pako';

import { AnimateChangeInHeight } from "@/components/utilities/animate/AnimateHeight";

import { generatePersonalitySysInst } from "@/utils/generatePersonalitySysInst";

import {
    independentInitOpenAI,
    generateChatCompletion
} from "@/utils/portableAi";

import { CharacterData, defaultCharacterData, AlternateInitialMessage } from "@/types/CharacterData";
import { DomainAttributeEntry } from "@/types/EEDomain"
import Markdown from 'react-markdown';


export default function Home() {
    const router = useRouter();
    const [characterData, setCharacterData] = useState<CharacterData>(defaultCharacterData);
    const [isPrefillButtonVisible, setIsPrefillButtonVisible] = useState(true);

    // const ButtonButMakeItMove = motion(Button);
    const { name, personality, scenario, initialMessage, alternateInitialMessages, plmex } = characterData;
    const [personalityFromScratchBlock, setPersonalityFromScratchBlock] = useState("");
    const [tagsScratch, setTagsScratch] = useState<{ tag: string }[]>([
        { tag: "name" },
        { tag: "age" },
        { tag: "gender" },
        { tag: "occupation" },
        { tag: "appearance" },
        { tag: "personality" },
        { tag: "traits" },
        { tag: "clothing style" },
        { tag: "skills" },
        { tag: "loves" },
        { tag: "hates" },
        { tag: "backstory" },
        { tag: "goals" },
        { tag: "romance" },
        { tag: "quirks" },
        { tag: "quotes" },
    ]);
    const [tagsScratchNotes, setTagsScratchNotes] = useState("");
    const [pfsbIsGenerating, setPfsbIsGenerating] = useState(false);
    const [pfsbResult, setPfsbResult] = useState("");
    const [pfsbShowResult, setPfsbShowResult] = useState(false);
    const [pfsbProgress, setPfsbProgress] = useState(0);
    const [pfsbReasoning, setPfsbReasoning] = useState("");
    const [pfsbReasoningFinish, setPfsbReasoningFinish] = useState(false);
    const [pfsbShowReasoning, setPfsbShowReasoning] = useState(true);

    const [pfsbSetupShow, setPfsbSetupShow] = useState(false);

    const reasoningContainerRef = useRef<HTMLDivElement>(null);
    const resultContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (reasoningContainerRef.current) {
            reasoningContainerRef.current.scrollTop = reasoningContainerRef.current.scrollHeight;
        }
    }, [pfsbReasoning]);

    useEffect(() => {
        if (resultContainerRef.current) {
            resultContainerRef.current.scrollTop = resultContainerRef.current.scrollHeight;
        }
    }, [pfsbResult]);

    const requiredFields = [characterData.name, characterData.personality, characterData.initialMessage];

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setCharacterData({ ...characterData, [e.target.name]: e.target.value });
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const target = e.target;
        const file = target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e: ProgressEvent<FileReader>) => {
                if (e.target) {
                    const base64String = e.target.result as string;
                    setCharacterData({ ...characterData, image: base64String ?? "" });
                } else {
                    console.error("FileReader target is null");
                }
            };
            reader.readAsDataURL(file);
        }
    };

    // const CHUNK_SIZE = 65536;
    // const toBase64Batch = (data: Uint8Array): string => {
    //     let result = '';
    //     for (let i = 0; i < data.length; i += CHUNK_SIZE) {
    //         const chunk = data.slice(i, i + CHUNK_SIZE); 
    //         const binaryString = String.fromCharCode(...chunk);
    //         result += btoa(binaryString);
    //     }
    //     return result;
    // };

    useEffect(() => {
        (async () => {
            await independentInitOpenAI()
        })();
    }, [])

    useEffect(() => {
        if (!pfsbIsGenerating) {
            setPfsbProgress(100);
            return;
        }

        const tags = tagsScratch.filter(tag => tag.tag.trim() !== "");

        if (pfsbResult === "" && pfsbReasoning === "") {
            setPfsbProgress(0);
            const interval = setInterval(() => {
                setPfsbProgress((prev) => {
                    if (prev >= 10) {
                        clearInterval(interval);
                        return 10;
                    }
                    return prev + 0.2;
                });
            }, 100);
            return () => clearInterval(interval);
        } else {
            if (tags.length === 0) {
                const interval = setInterval(() => {
                    setPfsbProgress((prev) => {
                        if (prev >= 95) return 95;
                        return prev + 1;
                    });
                }, 500);
                return () => clearInterval(interval);
            } else {
                const lowerResult = pfsbResult.toLowerCase();
                const detectedCount = tags.filter(t => lowerResult.includes(t.tag.trim().toLowerCase())).length;
                const tagProgress = (detectedCount / tags.length) * 90;
                const calculated = 10 + tagProgress;
                setPfsbProgress((prev) => Math.min(100, Math.max(prev, calculated)));
            }
        }
    }, [pfsbResult, pfsbReasoning, pfsbIsGenerating, tagsScratch]);

    const generatePersonalityBlock = () => {
        if (personalityFromScratchBlock.trim() === "") {
            toast.error("Please enter a description for your character.");
            return;
        }

        const tags = tagsScratch.filter(tag => tag.tag.trim() !== "");

        const sysInst = generatePersonalitySysInst(tags, tagsScratchNotes);

        console.log("generating");
        (async () => {
            try {
                let modelName = "gpt-3.5-turbo"
                const settings = localStorage.getItem("Proxy_settings");
                if (settings) {
                    const settingsParse = JSON.parse(settings)
                    modelName = settingsParse.modelName
                }

                setPfsbResult("");
                setPfsbReasoning("");
                setPfsbShowResult(true);
                setPfsbIsGenerating(true);
                
                const responseStream = generateChatCompletion({
                    model: modelName,
                    temperature: 0.7,
                    stream: true,
                    messages: [{
                        role: "system",
                        content: sysInst
                    }, {
                        role: "user",
                        content: personalityFromScratchBlock.trim()
                    }]
                });

                let accumulatedText = "";
                let accumulatedReasoning = "";
                for await (const chunk of responseStream) {
                    const content = chunk.choices?.[0]?.delta?.content || "";
                    accumulatedText += content;
                    if (accumulatedText !== "" && !pfsbReasoningFinish) {
                        setPfsbReasoningFinish(true);
                        setPfsbShowReasoning(false);
                    }
                    setPfsbResult(accumulatedText);

                    let c_reason = chunk.choices?.[0]?.delta?.reasoning_content?.[0]?.thinking || "";
                    if (c_reason === "") {
                        c_reason = chunk.choices?.[0]?.delta?.reasoning_content || chunk.choices?.[0]?.delta?.reasoning || "";
                    }
                    if (c_reason) {
                        accumulatedReasoning += c_reason;
                        setPfsbReasoning(accumulatedReasoning);
                    }
                }
                setPfsbIsGenerating(false);
            } catch (e) {
                console.error("Error generating personality block:", e);
                toast.error(`Failed to generate personality block. Please try again. (${e})`);
                setPfsbIsGenerating(false);
                setPfsbShowResult(false);
            }
        })();
    }

    const usePersonalityFromPFSB = () => {
        if (pfsbResult.trim() === "") {
            toast.error("No generated personality block to use.");
            return;
        }

        setCharacterData({ ...characterData, personality: pfsbResult });

        toast.success("Personality has been set!")
        setPfsbIsGenerating(false);
        setPfsbShowResult(false);
        setPfsbSetupShow(false);
    }

    const exportCharacter = () => {
        if (requiredFields.some(field => field.trim() === "")) {
            toast.error("Please fill in all required fields marked with the asterisk.");
            return;
        }

        if ((characterData.plmex.domain?.attributes ?? []).some(attr => attr.value === -1)) {
            toast.error("There are malformed attribute default values. Either edit or delete them.")
            return;
        }



        const simplifiedCharacterData = {
            ...characterData,
            alternateInitialMessages: alternateInitialMessages.map(msg => typeof msg === "string" ? msg : msg.initialMessage)
        };

        const timestamp = new Date().toLocaleString();
        const credit =
            `// Born from the Experience. A spark only found here.\n` +
            `// Handle with care. It remembers.\n\n` +
            `// ${timestamp} \n\n`;

        const characterJSON = JSON.stringify(simplifiedCharacterData, null, 2);

        const compressedData = pako.gzip(characterJSON, { level: 2 });

        const fileContent = new Uint8Array([...new TextEncoder().encode(credit), ...compressedData]);
        const blob = new Blob([fileContent], { type: 'application/octet-stream' });

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${characterData.name || "character"}.plmc`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        URL.revokeObjectURL(url);

        toast.success("Character downloaded to file.");
    };

    const loadCharacterData = () => {
        const savedCharacterData = localStorage.getItem("characterData");
        if (savedCharacterData) {
            const parsedData = JSON.parse(savedCharacterData);
            if (Array.isArray(parsedData.alternateInitialMessages)) {
                parsedData.alternateInitialMessages = parsedData.alternateInitialMessages.map((message: string) => ({
                    name: `Greeting ${Math.floor(Math.random() * 27631337)}`,
                    initialMessage: message
                }));
            }
            const { userName, userPersonality, ...rest } = parsedData
            // Don't carry over domain memories/attributes from a previous save
            // when creating a new character — they belong to the original domain.
            if (rest.plmex?.domain) {
                rest.plmex.domain = {
                    ...rest.plmex.domain,
                    memories: [],
                    attributes: [],
                };
            }
            // some weird edge cases
            if (!rest.plmex.dynamicStatuses) {
                rest.plmex.dynamicStatuses = []
            }
            if (!rest.plmex.invocations) {
                rest.plmex.invocations = []
            }
            setCharacterData(rest);
            toast.success("Character data loaded from previous save.");
            setIsPrefillButtonVisible(false);
        } else {
            toast.error("No saved character data found.");
        }
    };


    return (
        <div className="flex flex-col justify-center min-h-screen p-2 sm:p-8 gap-4 font-(family-name:--font-geist-sans)">
            <div className="flex justify-around items-center w-full h-fit!">
                <h1 className="scroll-m-20 text-2xl font-extrabold tracking-tight mt-8 sm:mt-0 pb-2 palmirror-exc-text w-full sm:w-auto text-center">
                    PalMirror Experience
                </h1>
                <Button variant="outline" className="hidden sm:block" onClick={() => { router.push('/') }}>Back</Button>
            </div>
            <h1 className="scroll-m-20 text-4xl font-extrabold tracking-tight my-10  w-auto text-center">
                <i>Your</i> character, <span className="palmirror-exc-text">supercharged.</span>
            </h1>
            <div className="px-2 lg:px-48 flex flex-col gap-3">
                {isPrefillButtonVisible && (
                    <Button variant="outline" onClick={loadCharacterData}>Pre-fill character data from previous save</Button>
                )}
                <p className="text-sm text-red-500">* Fields marked with asterisks are required.</p>
                <div className="flex flex-col gap-1">
                    <p>Character picture</p>
                    <div className="flex flex-col md:flex-row gap-2">
                        <img src={characterData.image !== "" ? characterData.image : undefined} alt="Character Picture" width={250} height={250} className={`rounded-full ${characterData.image ? 'block' : 'hidden'} size-40`} />
                        <Input id="picture" type="file" accept=".png, .jpg, .jpeg" onChange={handleImageChange} />
                    </div>
                </div>
                <div className="flex flex-col gap-1">
                    <Label htmlFor="name">Name <span className="text-sm text-red-500">*</span></Label>
                    <Input id="name" type="text" name="name" value={name} onChange={handleInputChange} autoComplete="off" />
                </div>
                <div className="flex flex-col gap-1">
                    <Label htmlFor="personality">Personality <span className="text-sm text-red-500">*</span></Label>
                    <Textarea id="personality" name="personality" value={personality} onChange={handleInputChange} autoComplete="off" />
                    <AnimateChangeInHeight className={`palmirror-exc rounded-2xl my-4 `}>
                        <div className={`p-4 px-6  `}>
                            <h1 className="font-bold text-2xl">Need some help?</h1>
                            <p className="opacity-50">Use your configured AI to generate a personality block for you. Creative, detailed, dense and SillyTavern-style.</p>
                            {pfsbSetupShow ? (
                                <AnimatePresence mode="popLayout">
                                    {pfsbShowResult ? (
                                        <motion.div
                                            key="genert"
                                            initial={{ scale: 0.9, x: 100, opacity: 0 }}
                                            animate={{ scale: 1, x: 0, opacity: 1 }}
                                            exit={{ scale: 0.9, x: 100, opacity: 0 }}
                                            transition={{ type: 'spring', mass: 1, stiffness: 100, damping: 16 }}
                                            className="my-3 flex flex-col gap-2">
                                            
                                            {pfsbIsGenerating && (
                                                <div className="flex flex-col gap-2 my-2 p-3 border border-white/10 rounded-xl">
                                                    <div className="flex justify-between items-center text-sm font-medium px-1">
                                                        <span className="animate-pulse palmirror-exc-text font-bold">Creating personality...</span>
                                                        <span className="flex items-center gap-0.5 opacity-85">
                                                            <NumberFlow value={Math.round(pfsbProgress)} />%
                                                        </span>
                                                    </div>
                                                    <Progress value={pfsbProgress} className="h-1.5 bg-white/10" innerClassName="bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 transition-all duration-1000 ease-out" />
                                                </div>
                                            )}

                                            {pfsbReasoning && (
                                                <div className="border border-white/10 rounded-xl my-2 font-sans">
                                                    <div className="p-3 px-5 flex flex-col gap-2">
                                                        <div className="flex justify-between items-center">
                                                            <Button 
                                                                variant="ghost" 
                                                                size="sm" 
                                                                className="h-7 text-xs opacity-50 hover:opacity-100"
                                                                onClick={() => setPfsbShowReasoning(!pfsbShowReasoning)}
                                                            >
                                                                {pfsbShowReasoning ? "Hide" : "Show"}
                                                            </Button>
                                                            <p className="italic font-bold text-sm opacity-25 text-end w-full tracking-wider">
                                                                Thinking
                                                            </p>
                                                        </div>
                                                        {pfsbShowReasoning && (
                                                            <div ref={reasoningContainerRef} className="max-h-48 overflow-y-auto text-xs italic opacity-60 whitespace-pre-wrap pl-3 py-1">
                                                                <Markdown>
                                                                    {pfsbReasoning}
                                                                </Markdown>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            <AnimatePresence mode="popLayout">
                                                {pfsbResult === "" ? (
                                                    <motion.div
                                                        key="placeholder"
                                                        exit={{ opacity: 0 }}
                                                        className="flex flex-col gap-2 animate-pulse">
                                                        <div className="h-6 bg-white/50 rounded-lg w-full"></div>
                                                        <div className="h-6 bg-white/50 rounded-lg w-full"></div>
                                                        <div className="h-6 bg-white/50 rounded-lg w-full"></div>
                                                        <div className="h-6 bg-white/50 rounded-lg w-1/2"></div>
                                                    </motion.div>
                                                ) : (
                                                    <motion.div
                                                        key="result"
                                                        initial={{ opacity: 0, filter: 'blur(10px)' }}
                                                        animate={{ opacity: 1, filter: 'blur(0px)' }}
                                                        transition={{ type: 'spring', mass: 1, stiffness: 100, damping: 16 }}
                                                        className="flex flex-col gap-2">
                                                        <p className="font-bold">Generated Personality:</p>
                                                        <div ref={resultContainerRef} className="border border-white/20 rounded-xl max-h-96 overflow-y-scroll p-4">
                                                            <p className="font-mono text-sm opacity-75 whitespace-pre-wrap">
                                                                {pfsbResult}
                                                            </p>
                                                        </div>

                                                        <div className="flex gap-2 mt-2">
                                                            <Button className="w-full" onClick={usePersonalityFromPFSB} disabled={pfsbIsGenerating}>Use this as personality</Button>
                                                            <Button className="w-full" onClick={() => {
                                                                setPfsbShowResult(false);
                                                                setPfsbIsGenerating(false);
                                                                setPfsbResult("");
                                                                setPfsbReasoning("");
                                                            }} variant="outline" disabled={pfsbIsGenerating}>Start over</Button>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </AnimatePresence>
                                        </motion.div>
                                    ) : (
                                        <motion.div
                                            key="initialGen"
                                            initial={{ scale: 0.9, x: -100, opacity: 0 }}
                                            animate={{ scale: 1, x: 0, opacity: 1 }}
                                            exit={{ scale: 0.9, x: -100, opacity: 0 }}
                                            transition={{ type: 'spring', mass: 1, stiffness: 100, damping: 16 }}
                                            className="my-3 flex flex-col gap-2">
                                            <div>
                                                <Label htmlFor="personalityFromScratch">Describe your character</Label>
                                                <Textarea id="personalityFromScratch" name="personalityFromScratch" value={personalityFromScratchBlock} onChange={(e) => setPersonalityFromScratchBlock(e.target.value)} autoComplete="off" />
                                            </div>
                                            <div className="flex flex-col gap-2 my-2">
                                                <Label>Attributes</Label>
                                                <div className="flex flex-wrap gap-2">
                                                    {tagsScratch.map((tag, idx) => (
                                                        <motion.div
                                                            layout
                                                            initial={{ scale: 0.8, opacity: 0 }}
                                                            animate={{ scale: 1, opacity: 1 }}
                                                            transition={{ type: 'spring', mass: 1, stiffness: 100, damping: 16 }}
                                                            key={idx} className="flex items-center bg-white/10 rounded-full px-3 py-2 gap-1">
                                                            <input
                                                                className="bg-transparent border-none outline-hidden w-14 lg:w-24 text-sm"
                                                                placeholder={"Attribute name"}
                                                                value={tag.tag}
                                                                onChange={e => {
                                                                    const newTags = [...tagsScratch];
                                                                    newTags[idx] = { tag: e.target.value };
                                                                    setTagsScratch(newTags);
                                                                }}
                                                            />
                                                            <Button
                                                                size="smIcon"
                                                                variant="ghost"
                                                                onClick={() => {
                                                                    setTagsScratch(tagsScratch.filter((_, i) => i !== idx));
                                                                }}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </motion.div>
                                                    ))}

                                                    <motion.div layout transition={{ type: 'spring', mass: 1, stiffness: 100, damping: 16 }}>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => setTagsScratch([...tagsScratch, { tag: "" }])}
                                                            className="rounded-full p-4"
                                                        >
                                                            <CirclePlus className="w-4 h-4" /> Add attribute
                                                        </Button>
                                                    </motion.div>
                                                </div>
                                            </div>
                                            <Label htmlFor="attributeNotes">Attribute notes</Label>
                                            <Input value={tagsScratchNotes} onChange={(e) => setTagsScratchNotes(e.target.value)} id="attributeNotes"></Input>
                                            <Button onClick={generatePersonalityBlock}>Start generating</Button>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            ) : (
                                <Button className="my-4 w-full" onClick={() => setPfsbSetupShow(true)}>Continue</Button>
                            )}
                        </div>
                    </AnimateChangeInHeight>
                </div>
                <div className="flex flex-col gap-1">
                    <Label htmlFor="scenario">Scenario</Label>
                    <Input id="scenario" name="scenario" value={scenario} onChange={handleInputChange} autoComplete="off" />
                </div>
                <div className="flex flex-col gap-1">
                    <Label htmlFor="initialMessage">Initial message (Greeting) <span className="text-sm text-red-500">*</span></Label>
                    <Textarea id="initialMessage" name="initialMessage" value={initialMessage} onChange={handleInputChange} autoComplete="off" />
                    <AnimatePresence mode="popLayout">
                        {alternateInitialMessages.map((altMes, index) => {
                            if (typeof altMes === "string") {
                                altMes = {
                                    name: `Greeting ${Math.floor(Math.random() * 27631337)}`,
                                    initialMessage: altMes
                                } as AlternateInitialMessage;
                            }

                            return (
                            <motion.div layout key={altMes.name}
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.8, opacity: 0 }}
                                transition={{ type: "spring" }}>
                                <Card>
                                    <CardContent className="p-4 flex flex-col gap-2">
                                        <div className="flex justify-between gap-2">
                                            <h1>Greeting <NumberFlow value={index + 2}></NumberFlow></h1>
                                            <Button variant="ghost" size="icon" onClick={() => {
                                                const newAlternateMessages = alternateInitialMessages.filter((_, i) => i !== index) as AlternateInitialMessage[];
                                                setCharacterData({ ...characterData, alternateInitialMessages: newAlternateMessages });
                                            }}><Trash2 /></Button>
                                        </div>
                                        <Textarea id={`altMessage-${index}`} name="initialMessage" value={altMes.initialMessage} onChange={(e) => {
                                            const newAlternateMessages = [...alternateInitialMessages] as AlternateInitialMessage[];
                                            newAlternateMessages[index] = { ...altMes, initialMessage: e.target.value };
                                            setCharacterData({ ...characterData, alternateInitialMessages: newAlternateMessages });
                                        }} autoComplete="off" />

                                    </CardContent>
                                </Card>
                            </motion.div>
                        )})}
                    </AnimatePresence>
                    <Button variant="outline" onClick={() => {
                        setCharacterData({ ...characterData, alternateInitialMessages: [...(alternateInitialMessages as AlternateInitialMessage[]), { name: `Greeting ${Math.floor(Math.random() * 27631337)}`, initialMessage: "" }] })
                    }}><CirclePlus />Add another</Button>
                </div>
                <div className="flex flex-col gap-1">
                    <AnimateChangeInHeight className="border rounded-lg palmirror-exc"> {/* all glowy because r u kidding?? this is palmirror experience!! */}
                        <div className="flex flex-col gap-9  p-8">
                            <div className="flex flex-col gap-1">
                                <h1 className="palmirror-exc-text text-2xl">Dynamic Statuses</h1>
                                <div className="flex flex-col gap-1">
                                    <p className="opacity-75 text-sm">These are the statuses that your character will have that can change throughout the conversation. For example, &quot;Mood&quot;, &quot;Energy&quot;, &quot;Trust&quot;, etc.</p>
                                    <p className="opacity-50 text-xs mt-4">Suggestions</p>
                                    <div className="flex gap-2 overflow-x-scroll">
                                        {["Mood", "Energy", "Trust", "Inner thoughts", "Attraction", "Tiredness"].map((suggestion) => (
                                            <Button key={suggestion} size="sm" variant="outline" onClick={() => {
                                                if (plmex.dynamicStatuses.findIndex(ds => ds.name.toLowerCase() === suggestion.toLowerCase()) === -1) {
                                                    setCharacterData({ ...characterData, plmex: { ...plmex, dynamicStatuses: [...plmex.dynamicStatuses, { key: Math.floor(Math.random() * 69420), name: suggestion, defaultValue: "0" }] } });
                                                }
                                            }}>{suggestion}</Button>
                                        ))}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <AnimatePresence mode="popLayout">
                                        {plmex.dynamicStatuses.map((dynStat, index) => (
                                            <motion.div layout key={dynStat.key}
                                                initial={{ scale: 0.8, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0.8, opacity: 0 }}
                                                transition={{ type: "spring", stiffness: 225, damping: 30 }}>
                                                <Card>
                                                    <CardContent className="p-4 flex flex-col xl:flex-row gap-2">
                                                        <div className="flex-1">
                                                            <Input id={`dynStatName-${index}`} type="text" name="name" value={dynStat.name} onChange={(e) => {
                                                                const newDynStatuses = [...plmex.dynamicStatuses];
                                                                newDynStatuses[index] = { ...dynStat, name: e.target.value };
                                                                setCharacterData({ ...characterData, plmex: { ...plmex, dynamicStatuses: newDynStatuses } });
                                                            }} autoComplete="off" placeholder="Status Name" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <Input id={`dynStatDefaultValue-${index}`} type="text" name="defaultValue" value={dynStat.defaultValue} onChange={(e) => {
                                                                const newDynStatuses = [...plmex.dynamicStatuses];
                                                                newDynStatuses[index] = { ...dynStat, defaultValue: e.target.value };
                                                                setCharacterData({ ...characterData, plmex: { ...plmex, dynamicStatuses: newDynStatuses } });
                                                            }} autoComplete="off" placeholder="Default Value" />
                                                        </div>
                                                        <Button variant="ghost" size="icon" onClick={() => {
                                                            const newDynStatuses = plmex.dynamicStatuses.filter((_, i) => i !== index);
                                                            setCharacterData({ ...characterData, plmex: { ...plmex, dynamicStatuses: newDynStatuses } });
                                                        }}><Trash2 /></Button>
                                                    </CardContent>
                                                </Card>
                                            </motion.div>
                                        ))}


                                    </AnimatePresence>

                                </div>
                                <Button key="ADDBUTTON" size="sm" variant="outline" onClick={() => {
                                    // if (plmex.dynamicStatuses.length < 5) {
                                    setCharacterData({ ...characterData, plmex: { ...plmex, dynamicStatuses: [...plmex.dynamicStatuses, { key: Math.floor(Math.random() * 69420), name: "", defaultValue: "" }] } })

                                    // } else {
                                    // toast.error("Do you really need more than 5?")
                                    // }
                                }}><CirclePlus /> Add</Button>
                            </div>
                            <div className="flex flex-col gap-1">
                                <h1 className="palmirror-exc-text text-2xl">Invocations</h1>
                                <div className="flex flex-col gap-1">
                                    <p className="opacity-75 text-sm">Invocations are actions your character can perform when triggered by specific keywords in the conversation. For example, playing a sound or showing an image.</p>
                                </div>
                                <div className="grid grid-cols-1 gap-2">
                                    <AnimatePresence mode="popLayout">
                                        {plmex.invocations.map((invocation, index) => (
                                            <motion.div layout key={invocation.key}
                                                initial={{ scale: 0.8, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0.8, opacity: 0 }}
                                                transition={{ type: "spring", stiffness: 225, damping: 30 }}>
                                                <Card>
                                                    <CardContent className="p-4 flex flex-col  gap-4">

                                                        <div className="flex gap-2">
                                                            <Button variant="ghost" size="icon" onClick={() => {
                                                                const newInvocations = plmex.invocations.filter((_, i) => i !== index);
                                                                setCharacterData({ ...characterData, plmex: { ...plmex, invocations: newInvocations } });
                                                            }}><Trash2 /></Button>
                                                            <Select value={invocation.type} onValueChange={(value: "sound" | "image") => {
                                                                const newInvocations = [...plmex.invocations];
                                                                newInvocations[index] = { ...invocation, type: value, data: "" };
                                                                setCharacterData({ ...characterData, plmex: { ...plmex, invocations: newInvocations } });
                                                            }}>
                                                                <SelectTrigger className="w-full">
                                                                    <SelectValue placeholder="Invocation type" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="sound">Play a sound</SelectItem>
                                                                    <SelectItem value="image">Show an image</SelectItem>
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                        <div className="flex flex-col md:flex-row gap-4">
                                                            <div className="flex flex-col gap-1 w-full">
                                                                <div className="flex gap-2 items-center">
                                                                    <p className="text-sm">Trigger</p>
                                                                    <Popover>
                                                                        <PopoverTrigger asChild>
                                                                            <Button variant="outline" size="smIcon"><BadgeInfo /></Button>
                                                                        </PopoverTrigger>
                                                                        <PopoverContent className="p-3 font-sans">
                                                                            <p>Trigger is the keyword PalMirror will look to activate this invocation.</p>
                                                                            <br />
                                                                            <h1 className="font-bold text-lg">Best Practices</h1>
                                                                            <p className="text-xs opacity-50">These largely apply to sound invocation, but other invocations is applicable.</p>
                                                                            <br />
                                                                            <div className="flex flex-col gap-2">
                                                                                <Card>
                                                                                    <CardContent className="p-3 flex flex-col gap-2">
                                                                                        <h1 className="font-bold text-lg">Paralanguage</h1>
                                                                                        <p className="text-sm">If you have paralanguage audio (such as grunting, sighing, laughing or any other non-verbal sound), use secial formatting using backticks (`) like the example below:</p>
                                                                                        <Card>
                                                                                            <CardContent className="p-3">
                                                                                                <div className="flex flex-col gap-1">
                                                                                                    <p className="flex gap-2 text-sm"><X className="opacity-50" /> &quot;grunts&quot;</p>
                                                                                                    <p className="flex gap-2 text-xs opacity-50"><X className="opacity-0" />Too generic</p>
                                                                                                    <p className="flex gap-2 text-sm"><Check className="opacity-50" /> &quot;`snd-grunt`&quot;</p>
                                                                                                    <p className="flex gap-2 text-xs opacity-50"><Check className="opacity-0" /> More explicit</p>
                                                                                                </div>
                                                                                            </CardContent>
                                                                                        </Card>
                                                                                    </CardContent>
                                                                                </Card>
                                                                                <Card>
                                                                                    <CardContent className="p-3 flex flex-col gap-2">
                                                                                        <h1 className="font-bold text-lg">Soundbite</h1>
                                                                                        <p className="text-sm">Soundbites are short snippets of a speech, like catchphrases from the character. You can use the phrases as-is.</p>
                                                                                        <Card>
                                                                                            <CardContent className="p-3">
                                                                                                <div className="flex flex-col gap-1">
                                                                                                    <p className="flex gap-2 text-sm"><Check className="opacity-50 min-w-7 h-7" /> &quot;I always come back.&quot;</p>
                                                                                                    <p className="flex gap-2 text-sm"><Check className="opacity-50 min-w-7 h-7" /> &quot;Let&apos;s be honest, it&apos;s better off in my hands.&quot;</p>
                                                                                                </div>
                                                                                            </CardContent>
                                                                                        </Card>
                                                                                    </CardContent>
                                                                                </Card>
                                                                            </div>
                                                                        </PopoverContent>
                                                                    </Popover>
                                                                </div>
                                                                <Input placeholder="=snd-grunt=" value={invocation.trigger} onChange={(e) => {
                                                                    const newInvocations = [...plmex.invocations];
                                                                    newInvocations[index] = { ...invocation, trigger: e.target.value };
                                                                    setCharacterData({ ...characterData, plmex: { ...plmex, invocations: newInvocations } });
                                                                }} autoComplete="off" />

                                                            </div>
                                                            <div className="flex flex-col gap-1 w-full">
                                                                <div className="flex gap-2 items-center">
                                                                    <p className="text-sm">Condition</p>
                                                                    <Popover>
                                                                        <PopoverTrigger asChild>
                                                                            <Button variant="outline" size="smIcon"><BadgeInfo /></Button>
                                                                        </PopoverTrigger>
                                                                        <PopoverContent className="p-3 font-sans">
                                                                            <p>Guides the LLM on when to generate the trigger.</p>
                                                                        </PopoverContent>
                                                                    </Popover>
                                                                </div>
                                                                <Input placeholder="Add this when {{char}} grunts." value={invocation.condition} onChange={(e) => {
                                                                    const newInvocations = [...plmex.invocations];
                                                                    newInvocations[index] = { ...invocation, condition: e.target.value };
                                                                    setCharacterData({ ...characterData, plmex: { ...plmex, invocations: newInvocations } });
                                                                }} autoComplete="off" />

                                                            </div>
                                                        </div>
                                                        <Button onClick={() => {
                                                            const input = document.createElement('input');
                                                            input.type = 'file';
                                                            input.accept = invocation.type === 'sound' ? 'audio/*' : 'image/*';
                                                            input.onchange = (e) => {
                                                                const file = (e.target as HTMLInputElement).files?.[0];
                                                                if (file) {
                                                                    const reader = new FileReader();
                                                                    reader.onload = (e: ProgressEvent<FileReader>) => {
                                                                        if (e.target) {
                                                                            const base64String = e.target.result as string;
                                                                            const newInvocations = [...plmex.invocations];
                                                                            newInvocations[index] = { ...invocation, data: base64String };
                                                                            setCharacterData({ ...characterData, plmex: { ...plmex, invocations: newInvocations } });
                                                                            toast.success(`${invocation.type.charAt(0).toUpperCase() + invocation.type.slice(1)} uploaded successfully.`);
                                                                        } else {
                                                                            console.error("FileReader target is null");
                                                                        }
                                                                    };
                                                                    reader.readAsDataURL(file);
                                                                }
                                                            };
                                                            input.click();
                                                        }}>Upload {invocation.type}</Button>
                                                        {invocation.data && (
                                                            <div className="flex flex-col gap-2" key={invocation.data}>
                                                                <p className="text-sm">Uploaded {invocation.type}:</p>
                                                                {invocation.type === 'sound' ? (
                                                                    <audio controls>
                                                                        <source src={invocation.data} type="audio/mpeg" />
                                                                        Your browser does not support the audio element.
                                                                    </audio>
                                                                ) : (
                                                                    <img src={invocation.data} alt="Uploaded image" className="max-w-full h-auto" />
                                                                )}
                                                            </div>
                                                        )}
                                                    </CardContent>
                                                </Card>
                                            </motion.div>
                                        ))}


                                    </AnimatePresence>

                                </div>
                                <Button key="ADDBUTTON" size="sm" variant="outline" onClick={() => {
                                    if (plmex.invocations.length < 10) {
                                        setCharacterData({ ...characterData, plmex: { ...plmex, invocations: [...plmex.invocations, { key: Math.floor(Math.random() * 69420), type: "sound", trigger: "", condition: "", data: "" }] } })

                                    } else {
                                        toast.error("Anything above 10 will explode your file (in terms of size).")
                                    }
                                }}><CirclePlus /> Add</Button>
                            </div>
                            <div className="flex flex-col gap-5">
                                <div className="flex items-center gap-2">
                                    <h1 className="palmirror-exc-text text-2xl">Domain</h1>
                                    <Popover>
                                        <PopoverTrigger asChild>
                                            <Button variant="outline" size="icon">
                                                <BadgeInfo />
                                            </Button>
                                        </PopoverTrigger>
                                        <PopoverContent className="p-3 font-sans">
                                            <p>Domains are a great way to enhance your character&apos;s memory, context awareness and tangibility. Store multiple chats within the same domain, and have memory and attributes cross over them.</p>
                                        </PopoverContent>
                                    </Popover>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="enableDomain"
                                        checked={plmex.domain?.active ?? false}
                                        onCheckedChange={(checked) =>
                                            setCharacterData({
                                                ...characterData,
                                                plmex: {
                                                ...plmex,
                                                domain: {
                                                    active: !!checked,
                                                    memories: plmex.domain?.memories ?? defaultCharacterData.plmex.domain!.memories,
                                                    attributes: plmex.domain?.attributes ?? defaultCharacterData.plmex.domain!.attributes,
                                                },
                                                },
                                            })
                                        }

                                    />

                                    <Label htmlFor="enableDomain">Enable domain</Label>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <h2 className="font-bold text-md">Attributes</h2>
                                    <div className="flex flex-col gap-1">
                                        <p className="opacity-75 text-sm">Domain attributes are long-term traits and values of your character that persist across chats within the same domain. The character may change them in realtime based on how you act or say.</p>
                                        <p className="opacity-50 text-xs mt-4">Suggestions</p>
                                        <div className="flex gap-2 overflow-x-scroll">
                                            {["Trust", "Attraction", "Admiration", "Gratitude", "Hatred", "Distrust", "Fear", "Loyalty", "Possessiveness", "Dependency", "Empathy"].map((suggestion) => (
                                                <Button key={suggestion} size="sm" variant="outline" onClick={() => {
                                                    if (characterData.plmex.domain) {
                                                        const newAttributes = [...(characterData.plmex.domain?.attributes ?? [])];
                                                        newAttributes.push({ key: Math.floor(Math.random() * 69420), attribute: suggestion, value: 0, history: [] });
                                                        setCharacterData({ ...characterData, plmex: { ...plmex, domain: { ...(plmex.domain ?? { active: false, memories: [], attributes: [] }), attributes: newAttributes } } });
                                                    }
                                                }}>{suggestion}</Button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex gap-2 flex-wrap justify-center">
                                        <AnimatePresence mode="popLayout">
                                            {characterData.plmex.domain?.attributes.map((attr: DomainAttributeEntry, idx) => (
                                                <motion.div
                                                initial={{ scale: 0.8, opacity: 0 }}
                                                animate={{ scale: 1, opacity: 1 }}
                                                exit={{ scale: 0.8, opacity: 0 }}
                                                transition={{ type: 'spring', mass: 1, damping: 21, stiffness: 161, delay: 0.05 * idx }}
                                                layout
                                                key={attr.key} className="flex flex-col items-center gap-2 border border-white/20 rounded-xl w-64 p-2 min-h-24">
                                                    <Input placeholder="Attribute name" className="font-semibold" value={attr.attribute} onChange={(e) => {
                                                        const newAttributes = [...(characterData.plmex.domain?.attributes ?? [])];
                                                        newAttributes[idx] = { ...attr, attribute: e.target.value }
                                                        setCharacterData({ ...characterData, plmex: { ...plmex, domain: { ...(plmex.domain ?? { active: false, memories: [], attributes: [] }), attributes: newAttributes } } });
                                                    }}></Input>
                                                    <div className="flex flex-row items-center">
                                                        <Input
                                                            placeholder="Attribute starting value"
                                                            className="font-semibold"
                                                            value={attr.value === -1 ? "" : attr.value}
                                                            onChange={(e) => {
                                                                const val = e.target.value;
                                                                const num = Number(val);

                                                                const newValue = val === "" || isNaN(num) ? -1 : Math.min(100, Math.max(0, num));

                                                                const newAttributes = [...(characterData.plmex.domain?.attributes ?? [])];
                                                                newAttributes[idx] = { ...attr, value: newValue };

                                                                setCharacterData({
                                                                ...characterData,
                                                                plmex: {
                                                                    ...plmex,
                                                                    domain: {
                                                                        ...(plmex.domain ?? { active: false, memories: [], attributes: [] }),
                                                                        attributes: newAttributes,
                                                                    },
                                                                },
                                                                });
                                                            }}
                                                        />

                                                        <p className="px-3 text-xl">%</p>

                                                    </div>
                                                    <div className="flex justify-end w-full">
                                                        <Button variant="outline" onClick={() => {
                                                            const newAttributes = characterData.plmex.domain?.attributes ? [...characterData.plmex.domain.attributes] : [];
                                                            newAttributes.splice(idx, 1);
                                                            setCharacterData({ ...characterData, plmex: { ...plmex, domain: { ...(plmex.domain ?? { active: false, memories: [], attributes: [] }), attributes: newAttributes } } });
                                                        }}><Trash2 /> Delete</Button>
                                                    </div>
                                                </motion.div>
                                            ))}
                                        </AnimatePresence>
                                    </div>
                                    <Button className="w-fit" variant="outline" onClick={() => {
                                        const newAttributes = characterData.plmex.domain?.attributes ? [...characterData.plmex.domain.attributes] : [];
                                        newAttributes.unshift({ key: Math.floor(Math.random() * 69420), attribute: "", value: 50, history: [] }); //copilot did the 69420 i kid u not
                                        setCharacterData({ ...characterData, plmex: { ...plmex, domain: { ...(plmex.domain ?? { active: false, memories: [], attributes: [] }), attributes: newAttributes } } });
                                    }}><CirclePlus /> Add Attribute</Button>
                                </div>
                            </div>
                        </div>
                    </AnimateChangeInHeight>
                </div>
                <Button onClick={exportCharacter} className="mt-5 transition-transform hover:scale-105 transform-gpu" variant="palmirror">Export character</Button>
            </div>
            <ToastContainer
                position="top-right"
                autoClose={5000}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                theme="dark"
            />
        </div>
    );
}
