import React from 'react';
import { NavLink } from 'react-router-dom';
import { ArrowLeft, Database, Layers, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';

interface ModulePlaceholderProps {
  moduleNumber: string;
  title: string;
  phase: string;
  description: string;
  plannedEntities: string[];
  keyFeatures: string[];
}

export const ModulePlaceholder: React.FC<ModulePlaceholderProps> = ({
  moduleNumber,
  title,
  phase,
  description,
  plannedEntities,
  keyFeatures,
}) => {
  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <NavLink to="/dashboard">
          <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />}>
            Back to Dashboard
          </Button>
        </NavLink>
        <Badge variant="purple">{phase}</Badge>
      </div>

      <Card>
        <CardHeader className="bg-slate-50/50">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Module {moduleNumber} Architecture
            </span>
            <CardTitle className="text-xl mt-1 text-slate-900">{title}</CardTitle>
          </div>
          <Badge variant="warning" dot>
            Pending Phase Implementation
          </Badge>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {description}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Planned Database Entities */}
            <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-3">
              <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                <Database className="w-4 h-4 text-brand-600" />
                Target Database Entities
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {plannedEntities.map((entity, i) => (
                  <li key={i} className="flex items-center gap-2 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                    <span>{entity}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Key Functional Highlights */}
            <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/60 space-y-3">
              <h4 className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                Specification Scope (23-Page PDF)
              </h4>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {keyFeatures.map((feat, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Quick jump to Active Phase 1 */}
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-emerald-950 text-xs">
                Phase 1 (Workforce & Attendance) is currently active and fully implemented.
              </p>
              <p className="text-emerald-800 text-[11px] mt-0.5">
                Explore worker directories, daily allotments, verified attendance & split-day cost allocations.
              </p>
            </div>
            <NavLink to="/workforce/workers">
              <Button size="sm" variant="success">
                Go to Workforce Master
              </Button>
            </NavLink>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
