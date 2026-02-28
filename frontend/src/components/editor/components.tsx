import { PlateElement, PlateLeaf } from '@platejs/core/react';
import { cn } from '../../utils/cn';

export const Block = ({ className, ...props }: any) => (
  <PlateElement className={cn('my-2', className)} {...props} />
);

export const Paragraph = (props: any) => (
  <PlateElement className="mb-4 text-base text-foreground" {...props} />
);

export const H1 = (props: any) => (
  <PlateElement className="mb-4 mt-6 text-4xl font-bold text-foreground" {...props} />
);

export const H2 = (props: any) => (
  <PlateElement className="mb-4 mt-6 text-3xl font-bold text-foreground" {...props} />
);

export const H3 = (props: any) => (
  <PlateElement className="mb-4 mt-6 text-2xl font-bold text-foreground" {...props} />
);

export const Blockquote = (props: any) => (
  <PlateElement className="my-4 border-l-4 border-muted-foreground/30 pl-4 italic text-muted-foreground" {...props} />
);

export const CodeBlock = (props: any) => (
  <PlateElement className="my-4 rounded bg-muted p-4 font-mono text-sm" {...props} />
);

export const Link = ({ className, ...props }: any) => (
  <PlateElement
    as="a"
    className={cn('font-medium text-primary underline decoration-primary underline-offset-4', className)}
    {...props}
  />
);

// Leaf components
export const Bold = ({ children, ...props }: any) => (
  <PlateLeaf as="strong" className="font-bold" {...props}>
    {children}
  </PlateLeaf>
);

export const Italic = ({ children, ...props }: any) => (
  <PlateLeaf as="em" className="italic" {...props}>
    {children}
  </PlateLeaf>
);

export const Code = ({ children, ...props }: any) => (
  <PlateLeaf as="code" className="rounded bg-muted px-[0.3em] py-[0.2em] font-mono text-sm" {...props}>
    {children}
  </PlateLeaf>
);
