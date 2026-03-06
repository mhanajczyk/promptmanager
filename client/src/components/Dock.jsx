import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  AnimatePresence,
} from 'framer-motion';
import {
  Children,
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const DOCK_HEIGHT = 128;
const DEFAULT_MAGNIFICATION = 80;
const DEFAULT_DISTANCE = 150;
const DEFAULT_PANEL_HEIGHT = 72;
const DEFAULT_BASE_WIDTH = 56;

const DockContext = createContext(undefined);

function DockProvider({ children, value }) {
  return <DockContext.Provider value={value}>{children}</DockContext.Provider>;
}

function useDock() {
  const context = useContext(DockContext);
  if (!context) {
    throw new Error('useDock must be used within a DockProvider');
  }
  return context;
}

function Dock({
  children,
  className = '',
  spring = { mass: 0.1, stiffness: 150, damping: 12 },
  magnification = DEFAULT_MAGNIFICATION,
  distance = DEFAULT_DISTANCE,
  panelHeight = DEFAULT_PANEL_HEIGHT,
  baseWidth = DEFAULT_BASE_WIDTH,
  fill = false,
}) {
  const mouseX = useMotionValue(Infinity);
  const isHovered = useMotionValue(0);

  const maxHeight = useMemo(() => {
    return Math.max(DOCK_HEIGHT, magnification + magnification / 2 + 4);
  }, [magnification]);

  const heightRow = useTransform(isHovered, [0, 1], [panelHeight, maxHeight]);
  const height = useSpring(heightRow, spring);

  return (
    <motion.div
      style={fill ? { scrollbarWidth: 'none' } : { height, scrollbarWidth: 'none' }}
      className="pm-dock-outer"
    >
      <motion.div
        onMouseMove={({ pageX }) => {
          isHovered.set(1);
          mouseX.set(pageX);
        }}
        onMouseLeave={() => {
          isHovered.set(0);
          mouseX.set(Infinity);
        }}
        className={`pm-dock-panel ${fill ? 'pm-dock-fill' : ''} ${className}`}
        style={{ height: panelHeight }}
        role="toolbar"
        aria-label="Navigation dock"
      >
        <DockProvider value={{ mouseX, spring, distance, magnification, baseWidth, fill }}>
          {children}
        </DockProvider>
      </motion.div>
    </motion.div>
  );
}

function DockItem({ children, className = '', onClick }) {
  const ref = useRef(null);
  const { distance, magnification, mouseX, spring, baseWidth, fill } = useDock();
  const isHovered = useMotionValue(0);

  const mouseDistance = useTransform(mouseX, (val) => {
    const domRect = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - domRect.x - domRect.width / 2;
  });

  const widthTransform = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [baseWidth, magnification, baseWidth]
  );

  const width = useSpring(widthTransform, spring);

  // In fill mode: scale on hover instead of width change
  const scaleTransform = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [1, 1.08, 1]
  );
  const scale = useSpring(scaleTransform, spring);

  return (
    <motion.div
      ref={ref}
      style={fill ? { scale } : { width }}
      onHoverStart={() => isHovered.set(1)}
      onHoverEnd={() => isHovered.set(0)}
      onFocus={() => isHovered.set(1)}
      onBlur={() => isHovered.set(0)}
      className={`pm-dock-item ${fill ? 'pm-dock-item-fill' : ''} ${className}`}
      tabIndex={0}
      role="button"
      aria-haspopup="true"
      onClick={onClick}
    >
      {Children.map(children, (child) =>
        cloneElement(child, { width: fill ? undefined : width, isHovered, fill })
      )}
    </motion.div>
  );
}

function DockLabel({ children, className = '', ...rest }) {
  const isHovered = rest.isHovered;
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!isHovered) return;
    const unsubscribe = isHovered.on('change', (latest) => {
      setIsVisible(latest === 1);
    });
    return () => unsubscribe();
  }, [isHovered]);

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: 1, y: -10 }}
          exit={{ opacity: 0, y: 0 }}
          transition={{ duration: 0.2 }}
          className={`pm-dock-label ${className}`}
          role="tooltip"
          style={{ x: '-50%' }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DockIcon({ children, className = '', ...rest }) {
  const width = rest.width;
  const fill = rest.fill;
  const fallback = useMotionValue(60);
  const widthTransform = useTransform(width ?? fallback, (val) => val * 0.75);

  // In fill mode, don't constrain icon width
  if (fill) {
    return (
      <div className={`pm-dock-icon ${className}`}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      style={{ width: widthTransform }}
      className={`pm-dock-icon ${className}`}
    >
      {children}
    </motion.div>
  );
}

export { Dock, DockIcon, DockItem, DockLabel };
