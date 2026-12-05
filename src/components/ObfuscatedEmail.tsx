'use client';

import React, { useState, useEffect } from 'react';

interface ObfuscatedEmailProps {
  user: string;
  domain: string;
  label?: string;
  className?: string;
}

export default function ObfuscatedEmail({ user, domain, label, className = "hover:text-white transition-colors cursor-pointer" }: ObfuscatedEmailProps) {
  const [email, setEmail] = useState("");

  useEffect(() => {
    // Build the email address client-side after mount
    setEmail(`${user}@${domain}`);
  }, [user, domain]);

  return (
    <a
      href={email ? `mailto:${email}` : "#"}
      onClick={(e) => {
        if (!email) e.preventDefault();
      }}
      className={className}
    >
      {label || (email ? email : `${user} [at] ${domain}`)}
    </a>
  );
}
