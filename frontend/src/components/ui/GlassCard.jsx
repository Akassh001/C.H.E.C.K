import React, { useState } from 'react';
import { theme } from '../../theme';

// ============================================================================
// GLASS CARD - OBSIDIAN AURORA DESIGN SYSTEM
// ============================================================================
// A sophisticated card component featuring:
// - Frosted glass effect with strong backdrop blur (like reference image)
// - Geometric corner accents (triangular notches)
// - Animated border glow on hover
// - Icon rotation micro-animation
// - Progress bar accent option for metric cards

const GlassCard = ({
  title,
  icon: Icon,
  children,
  // Safe default access
  accentColor = theme?.accent?.aurora || '#00f5d4',
  delay = 0,
  noPadding = false,
  className = '',
  style = {},
  // New props for enhanced cards
  progressValue = 0,
  compact = false,
  headerAction = null,
  showProgressBar = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`glass-card ${className}`}
      style={{
        // CHARCOAL GLASSMORPHISM - Solid visibility on pumpkin
        background: `linear-gradient(145deg, 
          rgba(45, 45, 45, 0.95) 0%, 
          rgba(35, 35, 35, 0.9) 100%)`,
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        border: `1px solid ${isHovered
          ? `rgba(${hexToRgb(accentColor)}, 0.5)`
          : 'rgba(255, 255, 255, 0.1)'}`,
        borderRadius: '16px',
        padding: noPadding ? 0 : compact ? theme?.space?.md || '16px' : theme?.space?.lg || '24px',
        position: 'relative',
        overflow: 'hidden',
        boxShadow: isHovered
          ? `0 20px 50px rgba(0, 0, 0, 0.6), 
             0 0 20px rgba(${hexToRgb(accentColor)}, 0.15),
             inset 0 0 0 1px rgba(255, 255, 255, 0.08)`
          : `0 4px 20px rgba(0, 0, 0, 0.5),
             inset 0 0 0 1px rgba(255, 255, 255, 0.05)`,
        transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        animation: `fadeSlideUp 0.5s ease-out ${delay}s both`,
        ...style
      }}
    >
      {/* Top accent glow line */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '1px',
        background: `linear-gradient(90deg, 
          transparent 0%, 
          ${accentColor}50 20%,
          ${accentColor}80 50%,
          ${accentColor}50 80%,
          transparent 100%)`,
        opacity: isHovered ? 1 : 0.6,
        transition: 'opacity 0.3s ease'
      }} />

      {/* Left accent glow line */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '1px',
        height: '30%',
        background: `linear-gradient(180deg, ${accentColor}60 0%, transparent 100%)`,
        opacity: isHovered ? 1 : 0.4,
        transition: 'opacity 0.3s ease'
      }} />

      {/* Geometric corner - Top Left */}
      <svg
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          opacity: isHovered ? 0.9 : 0.5,
          transition: 'opacity 0.3s ease'
        }}
        width="20" height="20" viewBox="0 0 20 20" fill="none"
      >
        <path d="M0 0 L20 0 L0 20 Z" fill={`${accentColor}10`} />
        <path d="M0 0 L16 0" stroke={accentColor} strokeWidth="1" opacity="0.6" />
        <path d="M0 0 L0 16" stroke={accentColor} strokeWidth="1" opacity="0.6" />
      </svg>

      {/* Geometric corner - Bottom Right */}
      <svg
        style={{
          position: 'absolute',
          bottom: 0,
          right: 0,
          opacity: isHovered ? 0.9 : 0.4,
          transition: 'opacity 0.3s ease'
        }}
        width="20" height="20" viewBox="0 0 20 20" fill="none"
      >
        <path d="M20 20 L0 20 L20 0 Z" fill={`${accentColor}08`} />
        <path d="M20 20 L4 20" stroke={accentColor} strokeWidth="1" opacity="0.4" />
        <path d="M20 20 L20 4" stroke={accentColor} strokeWidth="1" opacity="0.4" />
      </svg>

      {/* Subtle gradient overlay for depth */}
      <div style={{
        position: 'absolute',
        top: 0,
        right: 0,
        width: '60%',
        height: '60%',
        background: `radial-gradient(ellipse at top right, ${accentColor}06 0%, transparent 70%)`,
        pointerEvents: 'none'
      }} />

      {/* Header */}
      {title && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: noPadding ? 0 : compact ? '12px' : '16px',
          padding: noPadding ? (theme?.space?.lg || '24px') : 0,
          position: 'relative'
        }}>
          {Icon && (
            <div style={{
              padding: '8px',
              background: `linear-gradient(135deg, ${accentColor}20 0%, ${accentColor}08 100%)`,
              borderRadius: '10px',
              border: `1px solid ${accentColor}30`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transform: isHovered ? 'rotate(-5deg) scale(1.05)' : 'rotate(0) scale(1)',
              transition: 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
              boxShadow: isHovered ? `0 0 20px ${accentColor}30` : 'none'
            }}>
              <Icon size={16} color={accentColor} />
            </div>
          )}
          <span style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: theme?.text?.bright || '#fff',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            fontFamily: "'Inter', sans-serif"
          }}>
            {title}
          </span>

          {/* Decorative dots or Custom Action */}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
            {headerAction ? headerAction : (
              <div style={{ display: 'flex', gap: '4px' }}>
                {[1, 2, 3].map(i => (
                  <div
                    key={i}
                    style={{
                      width: '4px',
                      height: '4px',
                      borderRadius: '50%',
                      background: accentColor,
                      opacity: isHovered ? 1 - (i * 0.25) : 0.3,
                      transition: 'opacity 0.2s ease',
                      transitionDelay: `${i * 50}ms`
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Progress bar accent (for metric cards) */}
      {showProgressBar && (
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: '3px',
          background: 'rgba(255, 255, 255, 0.05)'
        }}>
          <div style={{
            height: '100%',
            width: `${Math.min(progressValue, 100)}%`,
            background: `linear-gradient(90deg, ${accentColor} 0%, ${accentColor}80 100%)`,
            boxShadow: `0 0 10px ${accentColor}60`,
            transition: 'width 0.5s ease-out'
          }} />
        </div>
      )}

      {/* Content */}
      {children}
    </div>
  );
};

// Helper function to convert hex to rgb
function hexToRgb(hex) {
  if (typeof hex !== 'string') return '0, 245, 212';
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (result) {
    return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
  }
  return '0, 245, 212'; // Fallback to aurora color
}

export default GlassCard;
