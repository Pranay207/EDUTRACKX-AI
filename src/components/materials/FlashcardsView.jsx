import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, RotateCw, Shuffle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function FlashcardsView({ material, subject }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cards, setCards] = useState(material.content.cards || []);
  const [showAll, setShowAll] = useState(false);

  const currentCard = cards[currentIndex];

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrevious = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleShuffle = () => {
    const shuffled = [...cards].sort(() => Math.random() - 0.5);
    setCards(shuffled);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const handleReset = () => {
    setCards(material.content.cards || []);
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  if (showAll) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">All Flashcards</h2>
          <Button variant="outline" onClick={() => setShowAll(false)}>
            Back to Study Mode
          </Button>
        </div>
        
        <div className="grid md:grid-cols-2 gap-4">
          {cards.map((card, idx) => (
            <Card key={idx} className="bg-white">
              <CardHeader>
                <CardTitle className="text-sm font-semibold text-gray-700">
                  Card {idx + 1}
                  {card.category && (
                    <Badge variant="outline" className="ml-2 text-xs">
                      {card.category}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-sm font-semibold text-blue-900 mb-1">Question:</p>
                  <p className="text-sm text-blue-800">{card.front}</p>
                </div>
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                  <p className="text-sm font-semibold text-green-900 mb-1">Answer:</p>
                  <p className="text-sm text-green-800">{card.back}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: subject?.color }}
                />
                <Badge variant="outline">{subject?.name}</Badge>
              </div>
              <CardTitle className="text-2xl">{material.title}</CardTitle>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleShuffle}>
                <Shuffle className="w-4 h-4 mr-2" />
                Shuffle
              </Button>
              <Button variant="outline" size="sm" onClick={handleReset}>
                <RotateCw className="w-4 h-4 mr-2" />
                Reset
              </Button>
              <Button variant="outline" size="sm" onClick={() => setShowAll(true)}>
                View All
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Progress */}
      <div className="text-center">
        <p className="text-lg font-semibold text-gray-700">
          Card {currentIndex + 1} of {cards.length}
        </p>
        <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
          <div 
            className="bg-purple-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / cards.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Flashcard */}
      <div className="flex items-center justify-center min-h-[400px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ rotateY: 0, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            exit={{ rotateY: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="w-full max-w-2xl"
          >
            <Card 
              className="cursor-pointer hover:shadow-2xl transition-shadow bg-gradient-to-br from-white to-purple-50 border-2 border-purple-200 min-h-[300px]"
              onClick={() => setIsFlipped(!isFlipped)}
            >
              <CardContent className="flex items-center justify-center p-12">
                <div className="text-center space-y-4">
                  <Badge className={`${isFlipped ? 'bg-green-600' : 'bg-blue-600'}`}>
                    {isFlipped ? 'Answer' : 'Question'}
                  </Badge>
                  
                  {currentCard.category && !isFlipped && (
                    <Badge variant="outline" className="ml-2">
                      {currentCard.category}
                    </Badge>
                  )}
                  
                  <motion.p 
                    key={isFlipped ? 'back' : 'front'}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-2xl font-semibold text-gray-900 leading-relaxed"
                  >
                    {isFlipped ? currentCard.back : currentCard.front}
                  </motion.p>
                  
                  <p className="text-sm text-gray-500 mt-4">
                    Click card to {isFlipped ? 'see question' : 'reveal answer'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-center gap-4">
        <Button
          variant="outline"
          size="lg"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          <ChevronLeft className="w-5 h-5 mr-2" />
          Previous
        </Button>
        
        <Button
          size="lg"
          onClick={() => setIsFlipped(!isFlipped)}
          className="bg-gradient-to-r from-purple-600 to-blue-600"
        >
          <RotateCw className="w-5 h-5 mr-2" />
          Flip Card
        </Button>
        
        <Button
          variant="outline"
          size="lg"
          onClick={handleNext}
          disabled={currentIndex === cards.length - 1}
        >
          Next
          <ChevronRight className="w-5 h-5 ml-2" />
        </Button>
      </div>
    </div>
  );
}
