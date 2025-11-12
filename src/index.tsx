import { defineApp } from '@tesseractpro/tpro-app-sdk'
import { useState, useEffect, useMemo, useRef, useCallback } from 'react'

// Square of Nine mathematical functions - Proper Gann implementation
const calculateSquareOfNine = (centerValue: number, rings: number) => {
  const grid: Array<{value: number, angle: number, ring: number, position: number, direction: string}> = []

  // Center value
  grid.push({ value: centerValue, angle: 0, ring: 0, position: 0, direction: 'center' })

  // The Square of Nine spirals outward from the center
  // Each "ring" represents one complete rotation around the square
  // Values increase as perfect squares: 1, 4, 9, 16, 25, 36, etc.

  let cellNumber = 1

  for (let ring = 1; ring <= rings; ring++) {
    // Each ring has 8 segments (4 sides × 2)
    const cellsInRing = ring * 8

    for (let i = 0; i < cellsInRing; i++) {
      // Calculate the position in the spiral
      cellNumber++

      // Value is based on the square root of the cell number from center
      const sqrtCenter = Math.sqrt(centerValue)
      const value = Math.pow(sqrtCenter + (cellNumber - 1) * 0.125, 2)

      // Calculate angle based on position in ring (0° at top, clockwise)
      const angle = (i / cellsInRing) * 360

      // Determine direction (N, NE, E, SE, S, SW, W, NW)
      let direction = ''
      if (angle < 22.5 || angle >= 337.5) direction = 'N'
      else if (angle < 67.5) direction = 'NE'
      else if (angle < 112.5) direction = 'E'
      else if (angle < 157.5) direction = 'SE'
      else if (angle < 202.5) direction = 'S'
      else if (angle < 247.5) direction = 'SW'
      else if (angle < 292.5) direction = 'W'
      else direction = 'NW'

      grid.push({ value, angle, ring, position: i, direction })
    }
  }

  return grid
}

const findClosestCell = (grid: ReturnType<typeof calculateSquareOfNine>, targetPrice: number) => {
  let closest = grid[0]
  let minDiff = Math.abs(grid[0].value - targetPrice)

  for (const cell of grid) {
    const diff = Math.abs(cell.value - targetPrice)
    if (diff < minDiff) {
      minDiff = diff
      closest = cell
    }
  }

  return closest
}

const calculateSupportResistance = (currentPrice: number) => {
  const sqrt = Math.sqrt(currentPrice)
  const levels: Array<{value: number, type: 'support' | 'resistance', angle: number}> = []

  // Cardinal angles (0°, 90°, 180°, 270°) - space them further apart
  // Use increments of 2, 4, 6 for better visual spacing
  for (let i of [-6, -4, -2, 2, 4, 6]) {
    levels.push({
      value: Math.pow(sqrt + i, 2),
      type: i < 0 ? 'support' : 'resistance',
      angle: 0
    })
  }

  // 45° angles (important in Gann theory) - also space them out more
  // Use increments matching the cardinal angles for consistency
  for (let i of [-6, -4, -2, 2, 4, 6]) {
    levels.push({
      value: Math.pow(sqrt + i * 0.707, 2), // cos(45°) = 0.707
      type: i < 0 ? 'support' : 'resistance',
      angle: 45
    })
  }

  return levels.sort((a, b) => a.value - b.value)
}

function SquareOfNineVisualizer({ currentPrice, centerValue, rings, context, hoveredCellRef }: { currentPrice: number, centerValue: number, rings: number, context: any, hoveredCellRef: React.MutableRefObject<{value: number, angle: number, ring: number} | null> }) {
  const grid = useMemo(() => calculateSquareOfNine(centerValue, rings), [centerValue, rings])
  const closestCell = useMemo(() => findClosestCell(grid, currentPrice), [grid, currentPrice])
  const levels = useMemo(() => calculateSupportResistance(currentPrice), [currentPrice])
  const [hoveredCell, setHoveredCell] = useState<{value: number, angle: number, ring: number} | null>(null)

  // Create a proper square grid layout
  const gridSize = rings * 2 + 1
  const squareGrid = useMemo(() => {
    const layout: Array<Array<typeof grid[0] | null>> = []
    for (let i = 0; i < gridSize; i++) {
      layout[i] = []
      for (let j = 0; j < gridSize; j++) {
        layout[i][j] = null
      }
    }

    // Place center
    const center = rings
    layout[center][center] = grid[0]

    // Place cells in spiral pattern
    let gridIndex = 1
    for (let ring = 1; ring <= rings; ring++) {
      const cellsInRing = ring * 8

      for (let i = 0; i < cellsInRing; i++) {
        if (gridIndex >= grid.length) break

        const cell = grid[gridIndex]
        const angle = cell.angle

        // Convert angle to grid position
        let row = center
        let col = center

        // Approximate grid position based on angle and ring
        const radians = (angle - 90) * (Math.PI / 180)
        row = center - Math.round(Math.sin(radians) * ring)
        col = center + Math.round(Math.cos(radians) * ring)

        if (row >= 0 && row < gridSize && col >= 0 && col < gridSize) {
          layout[row][col] = cell
        }

        gridIndex++
      }
    }

    return layout
  }, [grid, gridSize, rings])

  // Calculate cell size to fit screen - reserve 50px for stats bar
  const [cellSize, setCellSize] = useState(25)

  useEffect(() => {
    const calculateCellSize = () => {
      const statsBarHeight = 50
      const padding = 10
      const availableHeight = window.innerHeight - statsBarHeight - padding
      const availableWidth = window.innerWidth - padding

      // Account for gaps between cells (1px gap * (gridSize - 1))
      const gapTotal = gridSize - 1

      const maxCellWidth = Math.floor((availableWidth - gapTotal) / gridSize)
      const maxCellHeight = Math.floor((availableHeight - gapTotal) / gridSize)

      // Use the smaller dimension and cap at 35px max
      const calculatedSize = Math.min(maxCellWidth, maxCellHeight, 35)
      setCellSize(Math.max(calculatedSize, 18))
    }

    calculateCellSize()
    window.addEventListener('resize', calculateCellSize)
    return () => window.removeEventListener('resize', calculateCellSize)
  }, [gridSize])

  return (
    <div className="w-full h-full flex items-center justify-center relative" style={{ backgroundColor: 'var(--tpro-app-background)' }}>
      {/* Hover info - fixed position at top */}
      {hoveredCell && (
        <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded flex items-center gap-4" style={{ backgroundColor: 'var(--tpro-app-surface)', border: '1px solid var(--tpro-app-border)' }}>
          <span className="font-mono font-bold" style={{ color: 'var(--tpro-app-text)', fontSize: '16px' }}>{hoveredCell.value.toFixed(2)}</span>
          <span className="font-mono" style={{ color: 'var(--tpro-app-text-secondary)', fontSize: '13px' }}>R{hoveredCell.ring}</span>
          <span className="font-mono" style={{ color: 'var(--tpro-app-text-secondary)', fontSize: '13px' }}>{hoveredCell.angle.toFixed(0)}°</span>
        </div>
      )}

      {/* Main grid visualization */}
      <div className="w-full h-full flex flex-col overflow-auto p-4">
        <div className="flex items-center justify-center flex-1 w-full">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(20px, 30px))` }}>
          {squareGrid.map((row, rowIndex) =>
            row.map((cell, colIndex) => {
              if (!cell) {
                return (
                  <div
                    key={`empty-${rowIndex}-${colIndex}`}
                    className="bg-slate-800/30 border border-slate-700/30 aspect-square"
                  />
                )
              }

              const isClosest = cell.value === closestCell.value && cell.ring === closestCell.ring
              const diffPercent = Math.abs((cell.value - currentPrice) / currentPrice) * 100
              const isNearPrice = diffPercent < 2

              // Simpler, cleaner styling
              let cellBg = 'var(--tpro-app-surface)'
              let cellBorder = 'var(--tpro-app-border)'
              let cellText = 'var(--tpro-app-text-secondary)'
              let borderWidth = '1px'

              if (isClosest) {
                cellBg = '#10b981'
                cellBorder = '#059669'
                cellText = '#ffffff'
                borderWidth = '2px'
              } else if (isNearPrice) {
                cellBg = 'var(--tpro-app-accent)'
                cellBorder = 'var(--tpro-app-accent)'
                cellText = '#ffffff'
              } else if (cell.ring === 0) {
                cellBg = 'var(--tpro-app-accent)'
                cellBorder = 'var(--tpro-app-accent)'
                cellText = '#ffffff'
              }

              // Highlight cardinal angles (0°, 90°, 180°, 270°)
              const isCardinal =
                Math.abs(cell.angle % 90) < 5 ||
                Math.abs(cell.angle % 90) > 85

              // Highlight 45-degree angles (45°, 135°, 225°, 315°)
              const is45Degree =
                Math.abs((cell.angle - 45) % 90) < 5 ||
                Math.abs((cell.angle - 45) % 90) > 85

              if (isCardinal && !isClosest && !isNearPrice && cell.ring !== 0) {
                cellBorder = '#ef4444'
                borderWidth = '1.5px'
              } else if (is45Degree && !isClosest && !isNearPrice && cell.ring !== 0) {
                cellBorder = '#f59e0b'
                borderWidth = '1.5px'
              }

              // Much smaller font sizes to fit content
              const valueFontSize = Math.max(7, Math.floor(cellSize * 0.12))
              const angleFontSize = Math.max(6, Math.floor(cellSize * 0.09))

              const isHovered = hoveredCell?.value === cell.value && hoveredCell?.ring === cell.ring && hoveredCell?.angle === cell.angle

              return (
                <div
                  key={`cell-${rowIndex}-${colIndex}`}
                  className="flex flex-col items-center justify-center relative gap-0 aspect-square transition-all duration-100 cursor-pointer"
                  style={{
                    backgroundColor: cellBg,
                    border: `${borderWidth} solid ${cellBorder}`,
                    padding: '2px',
                    color: cellText,
                    transform: isHovered ? 'scale(1.5)' : 'scale(1)',
                    zIndex: isHovered ? 50 : 1,
                  }}
                  onMouseEnter={() => {
                    const cellData = {
                      value: cell.value,
                      angle: cell.angle,
                      ring: cell.ring,
                    }
                    setHoveredCell(cellData)
                    hoveredCellRef.current = cellData
                    context.draw.redraw()
                  }}
                  onMouseLeave={() => {
                    setHoveredCell(null)
                    hoveredCellRef.current = null
                    context.draw.redraw()
                  }}
                >
                  <div className="font-mono font-bold overflow-hidden text-ellipsis whitespace-nowrap" style={{ fontSize: `${valueFontSize}px`, lineHeight: 1, maxWidth: '100%' }}>
                    {cell.value.toFixed(0)}
                  </div>
                  <div className="font-mono overflow-hidden text-ellipsis whitespace-nowrap opacity-70" style={{ fontSize: `${angleFontSize}px`, lineHeight: 1, marginTop: '1px', maxWidth: '100%' }}>
                    {cell.angle.toFixed(0)}°
                  </div>
                </div>
              )
            })
          )}
        </div>
        </div>
      </div>
    </div>
  )
}

function App({ context }) {
  const [currentPrice, setCurrentPrice] = useState(0)
  const [centerValue, setCenterValue] = useState(0)
  const [rings, setRings] = useState(5)
  const [isPicking, setIsPicking] = useState(false)
  const initializedRef = useRef(false)
  const currentPriceRef = useRef(0)
  const centerValueRef = useRef(0)
  const hoveredCellRef = useRef<{value: number, angle: number, ring: number} | null>(null)

  useEffect(() => {
    // Load saved center value from storage (scoped to market symbol via key)
    const initializeCenter = async () => {
      const key = `center_value_${context.market.symbol}`
      const saved = await context.storage_get<number>(key)

      if (saved !== undefined) {
        setCenterValue(saved)
        centerValueRef.current = saved
        initializedRef.current = true
      }
      // If no saved value, we'll initialize on first bar update
    }
    initializeCenter()

    // Subscribe to bar updates
    const unsubscribe = context.on_bar_update((bar) => {
      setCurrentPrice(bar.close)
      currentPriceRef.current = bar.close

      // Initialize center value to current price if not yet initialized
      if (!initializedRef.current) {
        const newCenter = Math.round(bar.close)
        setCenterValue(newCenter)
        centerValueRef.current = newCenter
        initializedRef.current = true
      }
    })

    return () => {
      unsubscribe()
      initializedRef.current = false
    }
  }, [context])

  // Draw support/resistance lines on chart - use useCallback to avoid re-registering
  const handleChartRedraw = useCallback(({ width, height }) => {
    // Calculate support/resistance levels using refs
    const price = currentPriceRef.current
    const center = centerValueRef.current

    if (price === 0 || center === 0) return

    const levels = calculateSupportResistance(center)

    // Draw horizontal lines for each level
    levels.forEach((level) => {
      const y = context.price.to_y(level.value)

      // Skip if conversion failed or line is outside visible chart area
      if (y === null || y < 0 || y > height) return

      // Different colors for support and resistance
      const color = level.type === 'support' ? '#10b981' : '#ef4444'
      const lineStyle = level.angle === 45 ? [5, 5] : [] // Dashed for 45° angles

      // Draw the horizontal line
      context.draw.line(
        0,
        y,
        width,
        y,
        {
          stroke_color: color,
          stroke_width: 1.5,
          line_dash: lineStyle,
          opacity: 0.6
        }
      )

      // Draw label on the right side
      const labelText = `${level.value.toFixed(2)} (${level.type === 'support' ? 'S' : 'R'}${level.angle}°)`
      const labelX = width - 150

      context.draw.label(
        labelText,
        labelX,
        y,
        {
          // background_color and text_color will use theme defaults if not specified
          text_color: color, // Keep the support/resistance color for the text
          rounded: 2,
          padding: { x: 20, y: 12 },
          font_size: 11,
          check_bounds: { left: false, right: true, top: true, bottom: true },
          align: 'left',
          font_weight: 'normal',
          anchor: 'left-center'
        }
      )
    })

    // Draw info label in bottom left corner
    context.draw.label(
      `Square of Nine - Center: ${center.toFixed(0)}`,
      5,
      height - 5,
      {
        // background_color and text_color will use theme defaults
        text_color: '#10b981', // Keep the green color for emphasis
        rounded: 3,
        padding: { x: 20, y: 12 },
        font_size: 12,
        check_bounds: { left: true, right: false, top: false, bottom: true },
        align: 'left',
        font_weight: 'bold',
        anchor: 'left-bottom'
      }
    )

    // Draw horizontal line for hovered cell
    const hoveredCell = hoveredCellRef.current
    if (hoveredCell) {
      const y = context.price.to_y(hoveredCell.value)

      if (y !== null && y >= 0 && y <= height) {
        // Draw a bright yellow/gold line for the hovered price
        context.draw.line(
          0,
          y,
          width,
          y,
          {
            stroke_color: '#fbbf24',
            stroke_width: 2,
            opacity: 0.9
          }
        )

        // Draw label on the left side
        const labelText = `${hoveredCell.value.toFixed(2)} (R${hoveredCell.ring} ${hoveredCell.angle.toFixed(0)}°)`

        context.draw.label(
          labelText,
          5,
          y,
          {
            text_color: '#fbbf24',
            rounded: 2,
            padding: { x: 20, y: 12 },
            font_size: 11,
            check_bounds: { left: true, right: false, top: true, bottom: true },
            align: 'left',
            font_weight: 'bold',
            anchor: 'left-center'
          }
        )
      }
    }
  }, [context])

  // Register the draw callback once
  useEffect(() => {
    const unsubscribe = context.on_chart_redraw(handleChartRedraw)
    return unsubscribe
  }, [context, handleChartRedraw])

  const handlePickCenter = async () => {
    setIsPicking(true)
    try {
      const points = await context.pick(1, "Select center point")
      if (points && points.length > 0) {
        const newCenter = Math.round(points[0].price)
        setCenterValue(newCenter)
        centerValueRef.current = newCenter

        // Save to storage (scoped to market via key)
        const key = `center_value_${context.market.symbol}`
        await context.storage_set(key, newCenter)
        context.show_toast(`Center price set to ${newCenter}`, 'success')
      }
    } catch (error) {
      //const errorMsg = error instanceof Error ? error.message : String(error)
    } finally {
      setIsPicking(false)
    }
  }

  if (currentPrice === 0) {
    return (<></>);
  }

  return (
    <div className="w-full h-full bg-slate-950 overflow-auto flex flex-col">
      {/* Controls toolbar */}
      <div className="flex items-center gap-2 p-2" style={{ backgroundColor: 'var(--tpro-app-surface)', borderBottom: '1px solid var(--tpro-app-border)' }}>
        <button
          onClick={handlePickCenter}
          disabled={isPicking}
          className="px-3 py-1 rounded text-sm font-medium"
          style={{
            backgroundColor: isPicking ? 'var(--tpro-app-border)' : 'var(--tpro-app-accent)',
            color: '#ffffff',
            cursor: isPicking ? 'not-allowed' : 'pointer',
            opacity: isPicking ? 0.5 : 1,
          }}
        >
          {isPicking ? 'Picking...' : 'Pick Center Point'}
        </button>
        <span className="text-sm" style={{ color: 'var(--tpro-app-text-secondary)' }}>
          Center: {centerValue.toFixed(0)}
        </span>
      </div>

      {/* Main visualizer */}
      <div className="flex-1 overflow-auto">
        <SquareOfNineVisualizer
          currentPrice={currentPrice}
          centerValue={centerValue}
          rings={rings}
          context={context}
          hoveredCellRef={hoveredCellRef}
        />
      </div>
    </div>
  )
}

export default defineApp({
  manifest: {
    name: 'Square of Nine',
    version: '0.3.0',
    description: 'W.D. Square of Nine for Tesseract Pro',
    author: 'Emiel van Goor <info@tesseractpro.io>',
  },
  component: App,
})
