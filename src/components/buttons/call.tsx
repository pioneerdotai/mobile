import { Phone } from 'lucide-react-native';

import { BaseIconButton, type BaseIconButtonProps } from './base-icon-button';

export type CallButtonProps = Omit<BaseIconButtonProps, 'Icon' | 'iconStyle'>;

const CallButton = (props: CallButtonProps) => {
    return <BaseIconButton iconSize={18} Icon={Phone} {...props} />;
};

export { CallButton };
