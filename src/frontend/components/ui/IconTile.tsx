import React from "react";

/** The small accent square that holds a section's icon next to its title. */
export const IconTile: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
    {children}
  </div>
);
