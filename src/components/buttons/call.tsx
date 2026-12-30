import { Phone } from 'lucide-react-native';
import { useUnistyles } from 'react-native-unistyles';

import { BaseIconButton, type BaseIconButtonProps } from './base-icon-button';

export type CallButtonProps = Omit<BaseIconButtonProps, 'Icon' | 'iconStyle'>;

const CallButton = (props: CallButtonProps) => {
    const { theme } = useUnistyles();
    return <BaseIconButton iconSize={theme.space(4.5)} Icon={Phone} {...props} />;
};

export { CallButton };
