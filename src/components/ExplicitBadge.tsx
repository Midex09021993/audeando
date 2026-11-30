interface ExplicitBadgeProps {
  className?: string;
}

const ExplicitBadge = ({ className = "" }: ExplicitBadgeProps) => {
  return (
    <span
      className={`inline-flex items-center justify-center w-4 h-4 text-[9px] font-bold bg-muted-foreground/20 text-muted-foreground rounded-sm uppercase leading-none ${className}`}
      title="Explicit"
    >
      E
    </span>
  );
};

export default ExplicitBadge;