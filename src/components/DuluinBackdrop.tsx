import React from 'react';

export const DuluinBackdrop: React.FC = () => {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#F0F9FF]"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-gradient-to-br from-[#EFF6FF] via-[#F8FAFC] to-[#ECFDF5]" />
      <div className="hidden md:block absolute -top-28 -right-24 w-[420px] h-[420px] rounded-full bg-sky-200/35 blur-3xl animate-duluin-float" />
      <div className="hidden md:block absolute -bottom-28 -left-24 w-[380px] h-[380px] rounded-full bg-emerald-200/30 blur-3xl" />
      <div
        className="absolute inset-0 opacity-[0.32]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(14, 116, 144, 0.08) 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />
    </div>
  );
};
