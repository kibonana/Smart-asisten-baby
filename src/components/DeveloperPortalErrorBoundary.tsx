import React from 'react';
import { RoleErrorBoundary } from './RoleErrorBoundary';

interface DeveloperErrorBoundaryProps {
  onBackHome: () => void;
  children: React.ReactNode;
}

export const DeveloperPortalErrorBoundary: React.FC<DeveloperErrorBoundaryProps> = ({
  onBackHome,
  children,
}) => {
  return (
    <RoleErrorBoundary roleLabel="Portal Pengembang" onBackHome={onBackHome}>
      {children}
    </RoleErrorBoundary>
  );
};
