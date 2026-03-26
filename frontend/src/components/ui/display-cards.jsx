"use client";

import React, { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Sparkles } from "lucide-react";

function DisplayCard({
  className,
  icon = <Sparkles className="size-4 text-blue-300" />,
  title = "Featured",
  description = "Discover amazing content",
  date = "Just now",
  iconClassName = "text-blue-500",
  titleClassName = "text-blue-500",
}) {
  return (
    <div
      className={cn(
        "relative flex h-36 w-[22rem] -skew-y-[8deg] select-none flex-col justify-between rounded-xl border-2 backdrop-blur-sm px-4 py-3 transition-all duration-700 hover:border-white/20 [&>*]:flex [&>*]:items-center [&>*]:gap-2",
        className
      )}
      style={{
        boxShadow: "0 10px 30px -10px rgba(0,0,0,0.5), inset 0 0 20px rgba(0,0,0,0.5)",
        background: "rgba(5, 10, 15, 0.4)",
        borderColor: "rgba(255,255,255,0.05)",
      }}
    >
      <div>
        <span className={cn("relative inline-block rounded-full p-1", iconClassName)}>
          {icon}
        </span>
        <p className={cn("text-lg font-[JetBrains Mono] font-bold tracking-widest uppercase", titleClassName)}>{title}</p>
      </div>
      <p className="whitespace-nowrap text-sm text-gray-300 font-mono overflow-hidden text-ellipsis">{description}</p>
      <p className="text-gray-500 text-xs font-mono">{date}</p>
    </div>
  );
}

export default function DisplayCards({ cards, className }) {
  const defaultCards = [
    {
      className: "[grid-area:stack] hover:-translate-y-10 before:absolute before:w-[100%] before:outline-1 before:rounded-xl before:outline-border before:h-[100%] before:content-[''] before:bg-blend-overlay before:bg-background/50 grayscale-[100%] hover:before:opacity-0 before:transition-opacity before:duration:700 hover:grayscale-0 before:left-0 before:top-0 border-white/5",
    },
    {
      className: "[grid-area:stack] translate-x-16 translate-y-10 hover:-translate-y-1 before:absolute before:w-[100%] before:outline-1 before:rounded-xl before:outline-border before:h-[100%] before:content-[''] before:bg-blend-overlay before:bg-background/50 grayscale-[100%] hover:before:opacity-0 before:transition-opacity before:duration:700 hover:grayscale-0 before:left-0 before:top-0 border-white/5",
    },
    {
      className: "[grid-area:stack] translate-x-32 translate-y-20 hover:translate-y-10 border-white/5",
    },
  ];

  const initialCards = cards || defaultCards;
  const [displayCards, setDisplayCards] = useState(initialCards);

  useEffect(() => {
    if (cards) {
      setDisplayCards(cards);
    }
  }, [cards]);

  const handleCardClick = (clickedIndex) => {
    setDisplayCards((prevCards) => {
      const newCards = [...prevCards];
      const [clickedCard] = newCards.splice(clickedIndex, 1);
      newCards.unshift(clickedCard);
      return newCards;
    });
  };

  const stackClasses = [
    "hover:-translate-y-8 z-30 opacity-100 hover:opacity-100 transition-all duration-700",
    "translate-x-8 translate-y-6 hover:-translate-y-2 z-20 opacity-70 hover:opacity-100 transition-all duration-700",
    "translate-x-16 translate-y-12 hover:translate-y-4 z-10 opacity-40 hover:opacity-100 transition-all duration-700"
  ];

  return (
    <div className={cn("grid [grid-template-areas:'stack'] place-items-center opacity-100 animate-in fade-in-0 duration-700", className)}>
      {displayCards.map((cardProps, index) => (
        <div
          key={cardProps.id || index}
          onClick={() => handleCardClick(index)}
          className={cn("cursor-pointer [grid-area:stack]", stackClasses[index] || stackClasses[2])}
        >
          <DisplayCard {...cardProps} className={cn(cardProps.className, "pointer-events-none hover:pointer-events-auto")} />
        </div>
      ))}
    </div>
  );
}
