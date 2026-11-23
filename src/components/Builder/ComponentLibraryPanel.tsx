import React from 'react';
import {
  AlignLeft,
  Calendar,
  CheckSquare,
  ChevronDownCircle,
  CircleDot,
  Mic,
  SlidersHorizontal,
  Star,
  Type,
} from 'lucide-react';
import { QuestionType } from '../../types/voicyy';

export interface ComponentPaletteItem {
  type: QuestionType;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
}

export const QUESTION_PALETTE: ComponentPaletteItem[] = [
  {
    type: 'voice_response',
    title: 'Voice Response',
    description: 'First-class spoken audio capture (EN / HI)',
    icon: Mic,
    highlight: true,
  },
  {
    type: 'short_answer',
    title: 'Short Answer',
    description: 'Single-line text for names or quick inputs',
    icon: Type,
  },
  {
    type: 'long_answer',
    title: 'Long Answer',
    description: 'Multi-line paragraph for detailed thoughts',
    icon: AlignLeft,
  },
  {
    type: 'multiple_choice',
    title: 'Multiple Choice',
    description: 'Single selection from a list of options',
    icon: CircleDot,
  },
  {
    type: 'checkboxes',
    title: 'Checkboxes',
    description: 'Multi-select options with min/max limits',
    icon: CheckSquare,
  },
  {
    type: 'dropdown',
    title: 'Dropdown',
    description: 'Compact menu for longer option lists',
    icon: ChevronDownCircle,
  },
  {
    type: 'rating_scale',
    title: 'Rating Scale',
    description: 'Star or point rating (e.g., 1 to 5)',
    icon: Star,
  },
  {
    type: 'linear_scale',
    title: 'Linear Scale',
    description: 'Numeric spectrum (e.g., 1 to 10)',
    icon: SlidersHorizontal,
  },
  {
    type: 'date',
    title: 'Date',
    description: 'Calendar date selector',
    icon: Calendar,
  },
];

interface ComponentLibraryPanelProps {
  onAddQuestion: (type: QuestionType) => void;
}

export const ComponentLibraryPanel: React.FC<ComponentLibraryPanelProps> = ({
  onAddQuestion,
}) => {
  const handleDragStart = (e: React.DragEvent<HTMLButtonElement>, type: QuestionType) => {
    e.dataTransfer.setData('application/voicyy-component-type', type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside
      className="border p-4 flex flex-col gap-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
        borderRadius: 'var(--radius-card)',
      }}
      aria-label="Question component library"
    >
      <div>
        <h2
          className="text-sm font-semibold font-display"
          style={{ color: 'var(--text-primary)' }}
        >
          Component Library
        </h2>
        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Click or drag a question onto the canvas
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
        {QUESTION_PALETTE.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.type}
              type="button"
              draggable
              onDragStart={(e) => handleDragStart(e, item.type)}
              onClick={() => onAddQuestion(item.type)}
              className="w-full flex items-start gap-3 p-2.5 text-left border transition-colors hover:bg-[var(--bg-secondary)] cursor-grab active:cursor-grabbing"
              style={{
                borderColor: item.highlight
                  ? 'var(--accent-primary)'
                  : 'var(--border-hairline)',
                backgroundColor: item.highlight
                  ? 'var(--accent-primary-soft)'
                  : 'transparent',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <div
                className="p-1.5 rounded-md shrink-0 mt-0.5"
                style={{
                  backgroundColor: item.highlight
                    ? 'var(--accent-primary)'
                    : 'var(--bg-secondary)',
                  color: item.highlight ? 'var(--accent-contrast)' : 'var(--text-primary)',
                }}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div
                  className="text-xs font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.title}
                </div>
                <div
                  className="text-[11px] leading-snug mt-0.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
