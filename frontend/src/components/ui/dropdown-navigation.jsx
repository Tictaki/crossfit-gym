'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';

export function DropdownNavigation({ navItems = [], className = '' }) {
  const [openMenu, setOpenMenu] = useState(null);
  const [isHover, setIsHover] = useState(null);

  const handleHover = (menuLabel) => {
    setOpenMenu(menuLabel);
  };

  return (
    <ul className={`relative flex items-center space-x-0 ${className}`}>
      {navItems.map((navItem) => (
        <li
          key={navItem.id ?? navItem.label}
          className="relative"
          onMouseEnter={() => handleHover(navItem.label)}
          onMouseLeave={() => handleHover(null)}
        >
          {navItem.link && !navItem.subMenus ? (
            <a
              href={navItem.link}
              onClick={navItem.onClick}
              className="text-sm py-1.5 px-4 flex cursor-pointer group transition-colors duration-300 items-center justify-center gap-1 text-white/80 hover:text-white relative"
              onMouseEnter={() => setIsHover(navItem.id)}
              onMouseLeave={() => setIsHover(null)}
            >
              <span>{navItem.label}</span>
              {(isHover === navItem.id || openMenu === navItem.label) && (
                <motion.div
                  layoutId="public-nav-hover-bg"
                  className="absolute inset-0 size-full bg-white/10 border border-white/10"
                  style={{ borderRadius: 99 }}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.35 }}
                />
              )}
            </a>
          ) : (
            <button
              type="button"
              className="text-sm py-1.5 px-4 flex cursor-pointer group transition-colors duration-300 items-center justify-center gap-1 text-white/80 hover:text-white relative"
              onMouseEnter={() => setIsHover(navItem.id)}
              onMouseLeave={() => setIsHover(null)}
              onClick={navItem.onClick}
            >
              <span>{navItem.label}</span>
              {navItem.subMenus && (
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-300 ${openMenu === navItem.label ? 'rotate-180' : ''} group-hover:rotate-180`}
                />
              )}
              {(isHover === navItem.id || openMenu === navItem.label) && (
                <motion.div
                  layoutId="public-nav-hover-bg"
                  className="absolute inset-0 size-full bg-white/10 border border-white/10"
                  style={{ borderRadius: 99 }}
                  transition={{ type: 'spring', bounce: 0.2, duration: 0.35 }}
                />
              )}
            </button>
          )}

          <AnimatePresence>
            {openMenu === navItem.label && navItem.subMenus && (
              <div className="w-auto absolute left-0 top-full pt-3 z-50">
                <motion.div
                  className="bg-black/90 backdrop-blur-2xl border border-white/10 p-4 w-max shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
                  style={{ borderRadius: 16 }}
                  layoutId="public-nav-menu"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  transition={{ duration: 0.18 }}
                >
                  <div className="w-fit shrink-0 flex space-x-9 overflow-hidden">
                    {navItem.subMenus.map((sub) => (
                      <motion.div layout className="w-full" key={sub.title}>
                        <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-white/45">
                          {sub.title}
                        </h3>
                        <ul className="space-y-5">
                          {(sub.items || []).map((item) => {
                            const Icon = item.icon;
                            const content = (
                              <>
                                <div className="border border-white/10 bg-white/5 text-white rounded-md flex items-center justify-center size-9 shrink-0 group-hover:bg-primary-500/20 group-hover:border-primary-500/30 group-hover:text-primary-400 transition-colors duration-300">
                                  {Icon ? <Icon className="h-5 w-5 flex-none" /> : <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />}
                                </div>
                                <div className="leading-5 w-max max-w-[220px]">
                                  <p className="text-sm font-medium text-white shrink-0">
                                    {item.label}
                                  </p>
                                  {item.description && (
                                    <p className="text-xs text-white/50 shrink-0 group-hover:text-white/75 transition-colors duration-300">
                                      {item.description}
                                    </p>
                                  )}
                                </div>
                              </>
                            );

                            return (
                              <li key={item.label}>
                                {item.onClick ? (
                                  <button type="button" onClick={item.onClick} className="flex items-start space-x-3 group text-left">
                                    {content}
                                  </button>
                                ) : (
                                  <a href={item.href || '#'} className="flex items-start space-x-3 group">
                                    {content}
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </li>
      ))}
    </ul>
  );
}
