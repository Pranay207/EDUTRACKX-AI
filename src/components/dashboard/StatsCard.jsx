import React from "react";
import { Card } from "@/components/ui/card";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

export default function StatsCard({ title, value, subtitle, icon: Icon, trend, color = "blue" }) {
  const colorVariants = {
    blue: "from-blue-500 to-blue-600",
    green: "from-green-500 to-green-600",
    orange: "from-orange-500 to-orange-600",
    purple: "from-purple-500 to-purple-600",
    red: "from-red-500 to-red-600",
    indigo: "from-indigo-500 to-indigo-600",
  };

  const gradientClasses = colorVariants[color] || color;

  const getTrendIcon = () => {
    if (!trend) return null;
    if (trend > 0) return <ArrowUp className="h-4 w-4" />;
    if (trend < 0) return <ArrowDown className="h-4 w-4" />;
    return <Minus className="h-4 w-4" />;
  };

  const getTrendColor = () => {
    if (trend > 0) return "text-green-600";
    if (trend < 0) return "text-red-600";
    return "text-slate-600";
  };

  return (
    <Card className="relative overflow-hidden border-slate-200 bg-white/85 shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl">
      <div className="p-4 sm:p-5 lg:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-sm font-medium text-slate-600">{title}</p>
            <h3 className="break-words text-2xl font-bold text-slate-900 sm:text-3xl">{value}</h3>
            {subtitle ? <p className="mt-2 text-sm leading-6 text-slate-500">{subtitle}</p> : null}
            {trend !== undefined ? (
              <div className={`mt-3 flex items-center gap-1 text-sm font-medium ${getTrendColor()}`}>
                {getTrendIcon()}
                <span>{Math.abs(trend)}%</span>
              </div>
            ) : null}
          </div>
          <div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${gradientClasses} shadow-lg sm:h-14 sm:w-14`}>
            <Icon className="h-6 w-6 text-white sm:h-7 sm:w-7" />
          </div>
        </div>
      </div>
      <div className={`absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r ${gradientClasses}`} />
    </Card>
  );
}
