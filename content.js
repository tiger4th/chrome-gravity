// Chrome Gravity - Content Script

console.log("Chrome Gravity: Content script loaded");

// Initialize if page is already loaded, otherwise wait for load
if (document.readyState === 'complete' || document.readyState === 'interactive') {
    setTimeout(initGravity, 500);
} else {
    window.addEventListener('load', () => {
        setTimeout(initGravity, 500);
    });
}

function initGravity() {
    if (typeof Matter === 'undefined') {
        console.error("Chrome Gravity: Matter.js not found!");
        return;
    }

    // Disable scrolling to lock viewport (Google Gravity style)
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.height = '100vh';

    const Engine = Matter.Engine,
        Render = Matter.Render,
        Runner = Matter.Runner,
        Bodies = Matter.Bodies,
        Composite = Matter.Composite,
        Mouse = Matter.Mouse,
        MouseConstraint = Matter.MouseConstraint,
        Events = Matter.Events,
        Body = Matter.Body;

    // Create engine
    const engine = Engine.create();
    const world = engine.world;

    // Increase gravity for better falling effect (default is 1)
    world.gravity.y = 4;

    // Get viewport dimensions
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Create boundaries (walls and floor)
    const wallThickness = 100;
    const ground = Bodies.rectangle(width / 2, height + wallThickness / 2, width, wallThickness, { isStatic: true, render: { visible: false } });
    const leftWall = Bodies.rectangle(0 - wallThickness / 2, height / 2, wallThickness, height * 5, { isStatic: true, render: { visible: false } });
    const rightWall = Bodies.rectangle(width + wallThickness / 2, height / 2, wallThickness, height * 5, { isStatic: true, render: { visible: false } });

    Composite.add(world, [ground, leftWall, rightWall]);

    const elements = [];
    const bodies = [];

    // Helper to check visibility in viewport
    function isVisibleInViewport(elem) {
        if (!elem) return false;
        const style = window.getComputedStyle(elem);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;

        const rect = elem.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return false;

        // Minimum size check (increase to 30px to filter small elements)
        if (rect.width < 30 || rect.height < 30) return false;

        // Only include elements roughly in viewport
        const margin = 200;
        if (rect.bottom < -margin || rect.top > height + margin || rect.right < -margin || rect.left > width + margin) {
            return false;
        }

        return true;
    }

    // Select individual elements (Google Gravity style) for maximum scatter effect
    const selectors = [
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',  // Headings
        'p',                                   // Paragraphs
        'img',                                 // Images
        'a',                                   // Links
        'button',                              // Buttons
        'input', 'textarea',                   // Input fields
        'form',                                // Forms
        'nav',                                 // Navigation
        'li',                                  // List items
        'span',                                // Spans
        'div'                                  // Divs (filtered below)
    ];

    const allElements = document.querySelectorAll(selectors.join(', '));
    const processedElements = new Set();
    const candidates = [];

    allElements.forEach(el => {
        // Skip if already processed
        if (processedElements.has(el)) return;

        // Exclude script, style, link, meta
        if (['SCRIPT', 'STYLE', 'LINK', 'META', 'NOSCRIPT'].includes(el.tagName)) return;

        // Check visibility
        if (!isVisibleInViewport(el)) return;

        // For divs and spans, skip if they contain other targeted elements
        // (we want leaf elements, not container divs)
        if (el.tagName === 'DIV' || el.tagName === 'SPAN') {
            const hasTargetedChildren = Array.from(allElements).some(other =>
                other !== el && el.contains(other) && isVisibleInViewport(other)
            );
            if (hasTargetedChildren) return;
        }

        candidates.push(el);
        processedElements.add(el);
    });

    console.log(`Chrome Gravity: Found ${candidates.length} individual elements to animate`);

    candidates.forEach(el => {
        const rect = el.getBoundingClientRect();

        // Use viewport coordinates (no scroll offset for fixed positioning)
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;

        const body = Bodies.rectangle(x, y, rect.width, rect.height, {
            restitution: 0.4, // Increased bounciness to help elements separate
            friction: 0.2,    // Low friction for easy sliding
            density: 0.005,   // Lower density (light elements fall fast with strong gravity but don't block each other)
            frictionAir: 0.01 // Moderate air friction
        });

        // Add strong initial downward velocity to start falling immediately
        Body.setVelocity(body, { x: 0, y: 5 });

        // Save reference to DOM element
        body.domElement = el;
        // Save original dimensions
        body.domWidth = rect.width;
        body.domHeight = rect.height;

        bodies.push(body);
        elements.push(el);
    });

    Composite.add(world, bodies);

    // Now switch elements to fixed positioning
    elements.forEach((el, index) => {
        const body = bodies[index];
        el.style.position = 'fixed';
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.width = `${body.domWidth}px`;
        el.style.height = `${body.domHeight}px`;
        el.style.margin = '0';
        el.style.transformOrigin = '50% 50%';
        el.style.transition = 'none';
        el.style.zIndex = '1000';
        el.style.pointerEvents = 'auto'; // Enable mouse events for drag/drop

        // Prevent default click behavior (e.g., link navigation) during physics
        el.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
        }, true);
    });

    // Mouse control
    const mouse = Mouse.create(document.body);
    const mouseConstraint = MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: {
            stiffness: 0.5, // Increase stiffness for better drop response
            render: {
                visible: false
            }
        }
    });

    Composite.add(world, mouseConstraint);

    // Update loop
    Events.on(engine, 'afterUpdate', () => {
        bodies.forEach(body => {
            if (!body.domElement) return;

            const x = body.position.x;
            const y = body.position.y;
            const angle = body.angle;

            // Translate to top-left of the element for CSS transform
            const transX = x - body.domWidth / 2;
            const transY = y - body.domHeight / 2;

            body.domElement.style.transform = `translate(${transX}px, ${transY}px) rotate(${angle}rad)`;
        });
    });

    // Start engine
    const runner = Runner.create();
    Runner.run(runner, engine);

    console.log(`Chrome Gravity: Started with ${bodies.length} elements (Viewport Mode)`);
}
