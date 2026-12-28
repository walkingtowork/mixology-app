import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { PAGE_SCROLLER_ID } from '../../utils/pageScroll';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import AccountMenu from '../auth/AccountMenu';
import { useOrders } from '../orders/ordersContext';
import BrandMark from './BrandMark';
import { NAV_ITEMS, ORDERS_ICON } from './nav';
import NavIcon from './NavIcon';
import ToTop from './ToTop';
import './AppShell.css';

/** "Orders" with how many are waiting. The count is its own badge colour, never the active one. */
function OrdersLink({ className, waiting }: { className: string; waiting: number }) {
  return (
    <NavLink
      to="/orders"
      className={({ isActive }) => `${className}${isActive ? ' active' : ''}`}
      aria-label={waiting ? `Orders, ${waiting} waiting` : 'Orders'}
    >
      <NavIcon d={ORDERS_ICON} />
      <span className="nav-label">Orders</span>
      {waiting > 0 && <span className="nav-badge" aria-hidden="true">{waiting}</span>}
    </NavLink>
  );
}

/**
 * The navigation around the signed-in pages: a sidebar on desktop (an icon rail on tablets,
 * by CSS), or a top bar and bottom tab bar on phones. Only one set is rendered at a time, so
 * there is one nav landmark and one account menu on the page. On a phone only what's between the
 * bars scrolls, never the window (utils/pageScroll.ts).
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const waiting = useOrders().waiting?.length ?? 0;
  const phone = useMediaQuery(PHONE_QUERY);

  if (phone) {
    return (
      <div className="app app--phone">
        <header className="topbar">
          <BrandMark />
          <div className="topbar-actions">
            <ToTop />
            <AccountMenu />
          </div>
        </header>
        <main className="app-main" id={PAGE_SCROLLER_ID}>{children}</main>
        <nav className="tabbar" aria-label="Main">
          {NAV_ITEMS.filter(item => !item.desktopOnly).map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `tab-item${isActive ? ' active' : ''}`}>
              <NavIcon d={item.icon} />
              <span className="nav-label">{item.short ?? item.label}</span>
            </NavLink>
          ))}
          <OrdersLink className="tab-item" waiting={waiting} />
          <Link to="/recipes/new" className="tab-item tab-new" aria-label="New recipe">
            <span aria-hidden="true">+</span>
            <span className="nav-label">New</span>
          </Link>
        </nav>
      </div>
    );
  }

  return (
    <div className="app">
      <nav className="sidebar" aria-label="Main">
        <BrandMark />
        <Link to="/recipes/new" className="sidebar-new">
          <span aria-hidden="true">+</span><span className="nav-label">New recipe</span>
        </Link>
        <div className="sidebar-links">
          {NAV_ITEMS.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <NavIcon d={item.icon} />
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
          <OrdersLink className="nav-item" waiting={waiting} />
        </div>
        <div className="sidebar-account"><AccountMenu placement="up" /></div>
      </nav>
      <main className="app-main">{children}</main>
    </div>
  );
}
